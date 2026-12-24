/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import { expect, test, type Page } from '@playwright/test';
import { answer, message } from './false-answers.ts';
import { LONG, LONG_ID, makeLongNames } from './long-names.ts';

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

/** Opens each main page of a workspace whose names are one long word, at the two phone widths. */
test('no page scrolls to the side on a phone', async ({ page, browser }) => {
  test.setTimeout(900_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const { slug, members, roles, project, editor, app, fragment } = await makeLongNames(
    page,
    browser,
  );
  const pipeline = editor.split('/').at(-1);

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
    'New trigger': `${project}/pipelines/${pipeline}/triggers/new`,
    Secrets: `${project}/secrets`,
    'Project members': `${project}/members`,
    'Linked repository': `${project}/settings/repository`,
    Runners: `${w}/runners`,
    'New runner': `${w}/runners/new`,
    Apps: `${w}/apps`,
    'One app': app,
    Library: `${w}/library`,
    'One fragment': fragment,
    Marketplace: `${w}/marketplace`,
    'One package': `${w}/marketplace/${packageId}`,
    Members: members,
    Roles: roles,
    'New role': `${roles}/new`,
    'Workspace settings': `${w}/settings`,
    Integrations: `${w}/settings/integrations`,
    Profile: `${w}/account/profile`,
    Security: `${w}/account/security`,
    Tokens: `${w}/account/tokens`,
    Notifications: `${w}/notifications`,
    Tours: `${w}/help/tours`,
    'Release notes': `${w}/help/changelog`,
  };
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
    for (const size of SIZES) {
      await page.setViewportSize(size);
      // The page takes its new layout: a list of cards measures its box first.
      await page.waitForTimeout(300);
      const lines = await sideScroll(page);
      if (lines.length > 0) found[`${name} (${locale}) at ${size.width} px`] = lines;
    }
  }
  expect(found).toEqual({});
});
