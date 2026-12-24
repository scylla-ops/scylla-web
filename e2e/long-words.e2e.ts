/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import { expect, test, type Page } from '@playwright/test';
import { answer, message } from './false-answers.ts';
import { dismissOverlays, mailLink, newEmail, signIn, signUp, signUpAndIn } from './support.ts';

/** A name with no place to break: the widest letter, 50 times. */
const LONG = 'W'.repeat(50);
/** The same for a fragment, whose name takes lowercase letters only. */
const LONG_ID = 'w'.repeat(50);
/** The local part of an address: 36 letters, a plus sign and the 13 digits of the time. */
const LONG_LOCAL_PART = 36;

const SIZES = [
  { width: 1280, height: 900 },
  { width: 375, height: 812 },
];

/**
 * The parts of the open dialog that a long word pushes out of their box: a part out of the
 * edges of the content, and a box that scrolls to the side or that cuts its content with no
 * ellipsis. A text cut with an ellipsis, a field and a text for screen readers only do not count.
 */
const tooWide = (page: Page) =>
  page.evaluate(() => {
    const TOLERANCE = 0.5;
    const dialog = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
      ),
    ].at(-1);
    if (!dialog) return ['no open dialog'];

    const nameOf = (part: Element) => {
      const slot = part.getAttribute('data-slot');
      const text = part.textContent?.trim().replace(/\s+/g, ' ').slice(0, 24);
      return `${part.tagName.toLowerCase()}${slot ? `[${slot}]` : ''} "${text}"`;
    };
    const cuts = (part: Element) => getComputedStyle(part).overflowX !== 'visible';
    const onPurpose = (part: Element) =>
      part.matches('input, textarea, select') ||
      part.clientWidth <= 1 ||
      getComputedStyle(part).textOverflow === 'ellipsis';

    /** The cross of the dialog, the footer, and a stack of screens use the margin of the dialog. */
    const inMargin = (part: Element) =>
      part.closest('[data-slot="dialog-content"] > button') !== null ||
      part.matches('[data-slot="dialog-footer"], [data-slot="screen-stack"]');

    const lines: string[] = [];
    if (dialog.scrollWidth > dialog.clientWidth) {
      lines.push(`the dialog scrolls to the side: ${dialog.scrollWidth} px in ${dialog.clientWidth} px`);
    }
    const style = getComputedStyle(dialog);
    const outer = dialog.getBoundingClientRect();
    const start = outer.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const end = outer.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    /** A list that scrolls takes 4 px of the margin: the room of the ring of its rows. */
    const ringRoom = (part: Element) => (cuts(part) ? 4 : 0);

    for (const part of dialog.querySelectorAll('*')) {
      if (part.closest('svg') !== null && part.tagName !== 'svg') continue;
      let box = part.parentElement;
      while (box && box !== dialog && !cuts(box)) box = box.parentElement;
      // A box between the part and the dialog hides what goes out of it: the box itself counts.
      // Its start counts too: a row aligned to its end goes out on that side, with no scroll.
      const { left, right, width } = part.getBoundingClientRect();
      const inner = box && box !== dialog ? box.getBoundingClientRect() : { left: start, right: end };
      const out = Math.max(inner.left - left, box === dialog ? right - inner.right : 0);
      if (width > 1 && out > ringRoom(part) + TOLERANCE && !inMargin(part)) {
        lines.push(`${nameOf(part)}: ${out.toFixed(1)} px out of its box`);
      }
      if (cuts(part) && !onPurpose(part) && part.scrollWidth > part.clientWidth) {
        lines.push(`${nameOf(part)}: ${part.scrollWidth} px in a box of ${part.clientWidth} px`);
      }
    }
    return lines;
  });

/** Opens each dialog of a workspace whose names are one long word, and measures it at two widths. */
test('a long word stays inside the dialogs of the features', async ({ page, browser }) => {
  test.setTimeout(400_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize(SIZES[0]);
  await signUpAndIn(page, newEmail('w'.repeat(LONG_LOCAL_PART)), LONG);

  /** The second person of the workspace. */
  const person = `G${LONG.slice(1)}`;
  const guest = newEmail('g'.repeat(LONG_LOCAL_PART));

  /** Runs `open` at each width, measures the dialog, then goes away from the page. */
  const check = async (name: string, path: string, open: () => Promise<void>) => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto(path);
      await dismissOverlays(page);
      const notNow = page.getByRole('button', { name: 'Not now', exact: true });
      if (await notNow.isVisible()) await notNow.click();
      await open();
      expect.soft(await tooWide(page), `${name} at ${size.width} px`).toEqual([]);
    }
    await page.setViewportSize(SIZES[0]);
  };

  // The offer of the search tour is a dialog too.
  const dialog = page.locator('[data-slot="dialog-content"]');
  const alert = page.locator('[data-slot="alert-dialog-content"]');
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  const menuItem = async (item: string, action: string | RegExp) => {
    await button(`Actions for ${item}`).click();
    await page.getByRole('menuitem', { name: action }).click();
  };

  let editor = '';
  /** The save dialog of a node with one variable, whose key and value are long. */
  const openSaveFragment = async () => {
    if (new URL(page.url()).pathname !== editor) await page.goto(editor);
    await page.locator('.svelte-flow__node').last().click();
    await page.getByRole('tab', { name: 'Environment' }).click();
    await page.getByRole('button', { name: 'Add variable' }).click();
    await page.getByRole('textbox', { name: 'KEY' }).fill(LONG);
    await page.getByRole('textbox', { name: 'value' }).fill(LONG);
    await button('Save to library').click();
    await dialog.getByLabel('Name', { exact: true }).fill(LONG_ID);
    // The server takes a tag of 32 characters at most.
    await dialog.getByLabel('Tags').fill(LONG_ID.slice(0, 32));
    await dialog.getByLabel('Tags').press('Enter');
  };

  // The workspace, with a second person.
  await dismissOverlays(page);
  await button('Personal').click();
  await page.getByRole('menuitem', { name: 'Create a workspace' }).click();
  await dialog.getByLabel('Workspace name').fill(LONG);
  const slug = `long-${Date.now()}`;
  await dialog.getByLabel('Address').fill(slug);
  await dialog.getByRole('button', { name: 'Create Workspace' }).click();
  await expect(dialog).toBeHidden();
  const members = `/${slug}/access/members`;

  await page.goto(members);
  await dismissOverlays(page);
  await button('Add members').click();
  await dialog.locator('#add-members-people').fill(guest);
  await page.keyboard.press('Enter');
  await dialog.getByRole('button', { name: 'Add 1 member' }).click();
  await expect(dialog).toBeHidden();
  const other = await (await browser.newContext()).newPage();
  await signUp(other, guest, person);
  await signIn(other, guest);
  const invitation = new URL(await mailLink(guest, 'accept-invitation'));
  await other.goto(invitation.pathname + invitation.hash);
  await other.waitForURL(`**/${slug}/**`);
  await other.context().close();

  // A project with a pipeline and a secret.
  await page.goto(`/${slug}/projects/new/regular`);
  await dismissOverlays(page);
  await page.getByLabel('Project name').fill(LONG);
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(`**/${slug}/projects`);
  await page.locator('[data-tour="project-card"]').click();
  await page.waitForURL(/\/projects\/[^/]+/);
  const project = new URL(page.url()).pathname;
  await page.goto(`${project}/secrets`);
  await button('New secret').click();
  await dialog.getByLabel(/Secret name/).fill(LONG);
  await dialog.getByLabel(/^Value/).fill('long');
  await dialog.getByRole('button', { name: /^Create/ }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`${project}/create`);
  await page.getByLabel('Pipeline name').fill(LONG);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.waitForURL(url => !url.pathname.endsWith('/create'));
  await page.goto(project);
  await menuItem(LONG, 'Edit');
  await page.waitForURL(/\/edit\/[^/]+$/);
  editor = new URL(page.url()).pathname;

  // An app, a role, and a fragment with a parameter.
  await page.goto(`/${slug}/apps`);
  await button('Add an app').click();
  await dialog.getByLabel('Name').fill(LONG);
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByText('CI identity (OIDC)').click();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByLabel('Repository').fill('long/word');
  await dialog.getByRole('button', { name: 'Add identity' }).click();
  await dialog.getByRole('button', { name: 'Open app' }).click();
  await page.waitForURL(/\/apps\/[^/]+$/);
  const app = new URL(page.url()).pathname;
  await page.goto(`/${slug}/access/roles/new`);
  await page.getByLabel('Name', { exact: true }).fill(LONG);
  await page.getByRole('button', { name: 'Create role' }).click();
  await page.waitForURL(url => !url.pathname.endsWith('/new'));
  const roles = `/${slug}/access/roles`;
  await page.goto(members);
  await menuItem(person, 'Change roles');
  await dialog.getByRole('checkbox', { name: LONG }).click();
  await expect(dialog.getByRole('checkbox', { name: LONG })).toBeChecked();
  // The boxes ignore a click while a change runs.
  await expect(dialog.locator('[data-slot="checkbox"][data-readonly]')).toHaveCount(0);
  await dialog.getByRole('checkbox', { name: 'Workspace member' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Workspace member' })).not.toBeChecked();
  await openSaveFragment();
  await dialog.getByRole('button', { name: 'Save v1' }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`/${slug}/library`);
  await page.getByRole('link', { name: LONG_ID }).click();
  await page.waitForURL(/\/library\/[^/]+$/);
  const fragment = new URL(page.url()).pathname;

  await check('EditWorkspaceDialog', `/${slug}/projects`, async () => {
    await page.getByRole('button', { name: /^W{50}$/ }).last().click();
    // The actions of a row show under the pointer.
    await page.getByRole('menuitem', { name: LONG }).hover();
    await page.getByRole('menuitem', { name: LONG }).getByRole('button', { name: `Edit ${LONG}` }).click();
    await expect(dialog).toBeVisible();
  });
  await check('ChangeRolesDialog', members, async () => {
    await menuItem(person, 'Change roles');
    await expect(dialog.getByRole('checkbox').first()).toBeVisible();
  });
  await check('ChangeRolesDialog on the last role', members, async () => {
    await menuItem(person, 'Change roles');
    await dialog.getByRole('checkbox', { name: LONG }).click();
    await dialog.getByText('This is the last role of').scrollIntoViewIfNeeded();
  });
  await check('AddMembersDialog with a project role', members, async () => {
    await button('Add members').click();
    await dialog.locator('#add-members-people').fill(guest);
    await page.keyboard.press('Enter');
    await dialog.getByRole('button', { name: 'Add a project role' }).click();
    await dialog.getByRole('combobox', { name: 'Project', exact: true }).click();
    await page.getByRole('option', { name: LONG }).click();
    await dialog.getByRole('combobox', { name: 'Project roles' }).click();
    await page.getByRole('option').first().click();
  });
  await check('RemoveMemberDialog', members, async () => {
    await menuItem(person, 'Remove from the workspace');
    await expect(dialog).toBeVisible();
  });
  const secrets = `${project}/secrets`;
  await check('EditSecretDialog', secrets, async () => {
    await button(`Edit secret ${LONG}`).click();
    await expect(dialog).toBeVisible();
  });
  await check('ReplaceSecretValueDialog', secrets, async () => {
    await button(`Edit secret ${LONG}`).click();
    await dialog.getByLabel(/value/i).fill('longer');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(alert).toBeVisible();
  });
  await check('the delete of a secret', secrets, async () => {
    await menuItem(LONG, 'Delete');
    await expect(alert).toBeVisible();
  });
  await check('DeleteAppDialog', app, async () => {
    await page.getByRole('button', { name: /^(Actions|More)/ }).first().click();
    await page.getByRole('menuitem', { name: /Delete/ }).click();
    await expect(dialog).toBeVisible();
  });
  await check('DeleteRoleDialog', roles, async () => {
    await page.locator('tbody tr').filter({ hasText: LONG }).click();
    await page.getByRole('button', { name: /^Actions of/ }).click();
    await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
    await expect(dialog.getByText('1 holder has this role')).toBeVisible();
  });
  await check('SaveFragmentDialog', editor, openSaveFragment);
  await check('PipelinePickerDialog', fragment, async () => {
    await button('Use in a pipeline').click();
    await expect(dialog.getByRole('button', { name: LONG })).toBeVisible();
  });
  await check('PublishDialog', fragment, async () => {
    await button('Publish to marketplace').click();
    await expect(dialog).toBeVisible();
  });

  // A local server has no marketplace: the package is a false answer (`marketplace/v1/package.proto`).
  const packageId = '00000000-0000-7000-8000-000000000009';
  const secret = message([1, LONG], [2, 2]);
  const content = message([1, 1], [3, secret], [4, 'first']);
  await answer(
    page,
    'GetPackage',
    message([
      1,
      message(
        [1, message([1, packageId])],
        [2, LONG_ID],
        [3, LONG_ID],
        [4, 'A package'],
        [6, 1],
        [8, message([1, 1], [3, content])],
      ),
    ]),
  );
  for (const action of ['Add to library', 'Fork']) {
    await check(`AddToLibraryDialog, ${action}`, `/${slug}/marketplace/${packageId}`, async () => {
      await page.getByRole('button', { name: action, exact: true }).first().click();
      await expect(dialog.getByLabel('Name in the library')).toHaveValue(LONG_ID);
    });
  }

  // The link of a repository and its branches (`integrations/v1/vcs.proto`): no Git account here.
  await answer(
    page,
    'GetRepositoryLink',
    message([1, message([1, message([1, project.split('/').at(-1)!])], [4, 1], [7, 'long/word'], [9, 'main'])]),
  );
  await answer(
    page,
    'ListRefs',
    message([1, message([1, 'main'], [2, 1], [4, 1])], [1, message([1, LONG_ID], [2, 1])]),
  );
  await check('RunPipelineDialog', project, async () => {
    await button(`Run ${LONG}`).click();
    await dialog.getByLabel('Branch, tag or commit').click();
    const list = page.getByRole('listbox');
    await expect(list.getByRole('option', { name: LONG_ID })).toBeVisible();
    // The list is a layer over the dialog: its place is measured in the window.
    const { width } = page.viewportSize()!;
    await expect
      .soft(async () => {
        const box = (await list.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        // The same margin on the two sides of a row, and a short name whole before its hint.
        const row = (await list.getByRole('option').first().boundingBox())!;
        expect(box.x + box.width - (row.x + row.width)).toBeCloseTo(row.x - box.x, 1);
        const missing = await list.getByText('Use a commit SHA', { exact: true }).evaluate(name => {
          const text = document.createRange();
          text.selectNodeContents(name);
          return text.getBoundingClientRect().width - name.getBoundingClientRect().width;
        });
        // A name that misses a tenth of a pixel already shows its ellipsis.
        expect(missing).toBeLessThan(0.02);
      }, `the list of the branches at ${width} px`)
      .toPass({ timeout: 2000 });
  });
});
