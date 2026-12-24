/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import { expect, test, type Page } from '@playwright/test';
import { answer, message } from './false-answers.ts';
import { LONG, LONG_ID, makeLongNames } from './long-names.ts';
import { newEmail, signUpAndIn } from './support.ts';

const SIZES = [
  { width: 375, height: 812 },
  { width: 320, height: 640 },
];

/**
 * The boxes of the page that scroll to the side: the scroll area of the shell and the document.
 * Each line names the parts that go out the most.
 */
const sideScroll = (page: Page) =>
  page.evaluate(() => {
    const nameOf = (part: Element) => {
      const slot = part.getAttribute('data-slot') ?? part.getAttribute('data-part');
      const text = part.textContent?.trim().replace(/\s+/g, ' ').slice(0, 24);
      return `${part.tagName.toLowerCase()}${slot ? `[${slot}]` : ''} "${text}"`;
    };
    /** The right edge of a part and of its own text, which can go out of its box. */
    const rightOf = (part: Element) => {
      const range = document.createRange();
      const texts = [...part.childNodes].filter(node => node.nodeType === Node.TEXT_NODE);
      const edges = texts.map(node => {
        range.selectNodeContents(node);
        return range.getBoundingClientRect().right;
      });
      const cut = getComputedStyle(part).overflowX !== 'visible';
      return Math.max(part.getBoundingClientRect().right, ...(cut ? [] : edges));
    };
    /**
     * A box between the part and the page clips it, or scrolls in itself. An `absolute` part goes
     * out of a box that is not positioned.
     */
    const heldIn = (part: Element, box: Element) => {
      let { position } = getComputedStyle(part);
      for (let node = part.parentElement; node && node !== box; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (position === 'absolute' && style.position === 'static') continue;
        if (style.overflowX !== 'visible' || position === 'fixed') return true;
        position = style.position;
      }
      return position === 'fixed';
    };

    let frame = document.querySelector('[data-slot="page-header"], h1')?.parentElement ?? null;
    while (frame && getComputedStyle(frame).overflowY !== 'auto') frame = frame.parentElement;

    const lines: string[] = [];
    for (const box of [frame, document.scrollingElement]) {
      if (!box || box.scrollWidth <= box.clientWidth) continue;
      const edge = box.getBoundingClientRect().left + box.clientWidth;
      const widest = [...box.querySelectorAll('*')]
        .filter(part => part.closest('svg') === null && !heldIn(part, box))
        .map(part => ({ part, out: rightOf(part) - edge }))
        .filter(({ out }) => out > 0)
        .sort((a, b) => b.out - a.out)
        .slice(0, 3);
      lines.push(
        `${box.scrollWidth} px in ${box.clientWidth} px: ` +
          widest.map(({ part, out }) => `${nameOf(part)} ${out.toFixed(0)} px out`).join(', '),
      );
    }
    return lines;
  });

/** Opens each page in the two languages, and gives the pages that scroll to the side on a phone. */
const pagesThatScroll = async (page: Page, pages: Record<string, string>) => {
  const found: Record<string, string[]> = {};
  const visits = (['en', 'fr'] as const).flatMap(locale =>
    Object.entries(pages).map(([name, path]) => ({ locale, name, path })),
  );
  for (const { locale, name, path } of visits) {
    await page.setViewportSize(SIZES[0]);
    // The texts are longer in French.
    await page.evaluate(value => localStorage.setItem('scylla-locale', value), locale);
    await page.goto(path);
    await expect(page.locator('html'), name).toHaveAttribute('lang', locale);
    await expect(page.locator('h1').first(), name).toBeAttached();
    await expect(page.locator('main [aria-busy="true"]'), name).toHaveCount(0);
    // A page that the account cannot open goes to another address.
    expect(new URL(page.url()).pathname, name).toBe(path);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      // The page takes its new layout: a list of cards measures its box first.
      await page.waitForTimeout(300);
      const lines = await sideScroll(page);
      if (lines.length > 0) found[`${name} (${locale}) at ${size.width} px`] = lines;
    }
  }
  return found;
};

/** The main pages of a workspace whose names are one long word. */
test('no page scrolls to the side on a phone', async ({ page, browser }) => {
  test.setTimeout(900_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const { slug, members, roles, project, editor, app, fragment, button } = await makeLongNames(
    page,
    browser,
  );
  const pipeline = editor.split('/').at(-1);

  // A runner, a schedule, and a job that waits for a runner.
  await page.goto(`/${slug}/runners/new`);
  await page.getByLabel('Name').first().fill(LONG);
  await page.getByRole('button', { name: 'Add runner' }).click();
  await page.waitForURL(/\/runners\/[^/]+\/connect$/);
  const runner = new URL(page.url()).pathname.replace(/\/connect$/, '');
  await page.goto(`${project}/pipelines/${pipeline}/triggers/new`);
  await page.getByLabel('Name', { exact: true }).fill(LONG);
  await page.locator('main').getByRole('button', { name: 'Create', exact: true }).click();
  await page.waitForURL(url => !url.pathname.endsWith('/new'));
  await button(`Actions for ${LONG}`).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.waitForURL(/\/triggers\/[^/]+\/edit$/);
  const trigger = new URL(page.url()).pathname;
  await page.goto(project);
  await page.locator('[data-tour="pipeline-run"] button').first().click();
  await page.locator('[data-tour="pipeline-history"] [data-item-id]').first().click();
  await page.waitForURL(/\/jobs\/[^/]+$/);
  const job = new URL(page.url()).pathname;

  // A role of the server, which is read only, and a role of the workspace.
  const rolePage = async (name: string) => {
    await page.goto(roles);
    // A person can have the name of the role: only the name of a role is a title too.
    await page.locator(`main tr button[data-hint="${name}"]`).first().click();
    await page.waitForURL(url => url.pathname.startsWith(`${roles}/`));
    return new URL(page.url()).pathname;
  };
  const builtInRole = await rolePage('Workspace owner');
  const customRole = await rolePage(LONG);

  // A local server has no marketplace: the package is a false answer (`marketplace/v1/package.proto`).
  const packageId = '00000000-0000-7000-8000-000000000009';
  await answer(
    page,
    'GetPackage',
    message([
      1,
      message(
        [1, message([1, packageId])],
        [2, LONG_ID],
        [3, LONG_ID],
        [4, LONG],
        [6, 1],
        [8, message([1, 1], [3, message([1, 1], [4, 'first'])])],
      ),
    ]),
  );

  const w = `/${slug}`;
  const pages = {
    Dashboard: `${w}/dashboard`,
    Projects: `${w}/projects`,
    'New project': `${w}/projects/new`,
    'New empty project': `${w}/projects/new/regular`,
    Pipelines: project,
    'New pipeline': `${project}/create`,
    'Edit a pipeline': editor,
    Jobs: `${project}/pipelines/${pipeline}/jobs`,
    Triggers: `${project}/pipelines/${pipeline}/triggers`,
    'One job': job,
    'New trigger': `${project}/pipelines/${pipeline}/triggers/new`,
    'Edit a trigger': trigger,
    Secrets: `${project}/secrets`,
    'Project members': `${project}/members`,
    'Linked repository': `${project}/settings/repository`,
    Runners: `${w}/runners`,
    'New runner': `${w}/runners/new`,
    'One runner': runner,
    'Connect a runner': `${runner}/connect`,
    Apps: `${w}/apps`,
    'One app': app,
    Library: `${w}/library`,
    'One fragment': fragment,
    Marketplace: `${w}/marketplace`,
    'One package': `${w}/marketplace/${packageId}`,
    Members: members,
    Roles: roles,
    'One built-in role': builtInRole,
    'One role': customRole,
    'New role': `${roles}/new`,
    'Workspace settings': `${w}/settings`,
    Integrations: `${w}/settings/integrations`,
    Profile: `${w}/account/profile`,
    Security: `${w}/account/security`,
    Tokens: `${w}/account/tokens`,
    Notifications: `${w}/notifications/inbox`,
    Tours: `${w}/help/tours`,
    'Release notes': `${w}/help/changelog`,
  };
  expect(await pagesThatScroll(page, pages)).toEqual({});
});

/**
 * The pages of the administration, for an account that is no administrator: its permissions and the
 * lists are false answers (`access_service.proto`, `user_admin_service.proto`, `role_service.proto`,
 * `workspace_service.proto`, `settings_service.proto`, `mail_settings_service.proto`,
 * `vcs_app_service.proto`).
 */
test('no page of the administration scrolls to the side on a phone', async ({ page }) => {
  test.setTimeout(600_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpAndIn(page, newEmail('admin'));

  const id = (end: number) => message([1, `00000000-0000-7000-8000-00000000000${end}`]);
  const userId = '00000000-0000-7000-8000-000000000001';
  const email = `${'w'.repeat(36)}@example.com`;
  const user = message([1, id(1)], [2, LONG], [3, LONG_ID], [4, email], [5, 'active'], [6, 1]);
  const role = message([1, 'auditor'], [2, LONG], [3, LONG], [4, 'platform'], [5, 'user'], [7, 1]);
  const workspace = message([1, id(2)], [2, LONG], [3, LONG_ID]);
  const relay = message([1, `${LONG_ID}.example.com`], [2, 587], [3, 2], [4, email], [6, email]);
  const vcsApp = message([1, id(3)], [2, 1], [3, '1'], [4, LONG_ID], [5, LONG], [6, LONG_ID]);
  const permissions = [
    'list_users',
    'get_user',
    'create_user',
    'update_user',
    'delete_user',
    'list_all_workspaces',
    'grant',
    'grant_instance_admin',
    'list_roles',
    'create_role',
    'update_instance_settings',
    'start_git_hub_manifest',
  ];
  const answers = {
    CheckPermissions: message(
      ...permissions.map((name): [number, Buffer] => [1, message([1, name], [2, 1])]),
    ),
    ListUsers: message(
      [1, message([1, user], [2, message([1, 'auditor'], [2, LONG])], [3, LONG])],
      [3, 1],
      [4, 1],
    ),
    GetUser: message([1, user]),
    ListUserSessions: message([
      1,
      message([1, id(4)], [2, 'password'], [3, LONG], [4, '10.0.0.1']),
    ]),
    ListRoles: message([1, role]),
    GetRole: message([1, role]),
    ListRoleHolders: message(),
    ListAllWorkspaces: message([1, workspace], [4, 1]),
    GetInstanceSettings: message([1, message([1, 1], [3, 5], [4, 100])]),
    GetMailSettings: message([1, message([1, relay], [2, LONG_ID])]),
    GetVcsApp: message([1, vcsApp]),
  };
  for (const [method, response] of Object.entries(answers)) await answer(page, method, response);

  const pages = {
    Users: '/admin/users',
    'One user': `/admin/users/${userId}`,
    Workspaces: '/admin/workspaces',
    Roles: '/admin/roles',
    'One role': '/admin/roles/auditor',
    'New role': '/admin/roles/new',
    Settings: '/admin/settings',
    Mail: '/admin/mail',
    'Git providers': '/admin/git-providers',
    Legal: '/admin/legal',
    Extensions: '/admin/extensions',
  };
  expect(await pagesThatScroll(page, pages)).toEqual({});
});
