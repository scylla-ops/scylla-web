/// <reference lib="dom" />
// A frame reader runs in the page: it reads the DOM types.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { clippedParts, clippedWhileKeying } from './clipped.ts';
import { dismissOverlays, newEmail, signUpAndIn } from './support.ts';

/**
 * Known cuts that this check does not own. At a phone width, the content of the runner widget is
 * taller than the widget: the box of its button is out of the widget. That is a layout change of
 * the widget, not a ring room.
 */
const KNOWN = [/^(focus|rest): button "Add a runner": bottom [\d.]+ px edge, cut by widget /];

const measure = async (...args: Parameters<typeof clippedParts>) =>
  (await clippedParts(...args)).filter(line => !KNOWN.some(known => known.test(line)));

/**
 * The box of the second screen of a dialog (`offsetLeft`, `offsetWidth`, `inert`) at each frame
 * for one second. Start it before the click that sends the screen back.
 */
const secondScreenFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ inert: boolean; box: [number, number] }[]>(resolve => {
        const frames: { inert: boolean; box: [number, number] }[] = [];
        const start = performance.now();
        const read = () => {
          const screen = document.querySelector<HTMLElement>(
            '[data-slot="dialog-content"] [data-slot="screen-stack"] > [data-screen="second"]',
          );
          if (screen) {
            frames.push({
              inert: screen.hasAttribute('inert'),
              box: [screen.offsetLeft, screen.offsetWidth],
            });
          }
          if (performance.now() - start < 1000) requestAnimationFrame(read);
          else resolve(frames);
        };
        // The first read is at once: it is the box before the click.
        read();
      }),
  );

/**
 * Scrolls the list of the widget kinds to its start and takes the focus off. Gives the first chip
 * that the right edge of the list cuts, and a point on its visible part.
 */
const firstCutChip = (list: Locator) =>
  list.evaluate(element => {
    (document.activeElement as HTMLElement | null)?.blur();
    element.scrollLeft = 0;
    const edge = element.getBoundingClientRect().right;
    const index = [...element.querySelectorAll('button')].findIndex(button => {
      const box = button.getBoundingClientRect();
      return box.left < edge - 12 && box.right > edge;
    });
    const box = element.querySelectorAll('button')[index]?.getBoundingClientRect();
    return box ? { index, x: box.left + 6, y: box.top + box.height / 2 } : null;
  });

// A container that clips cuts the focus ring, the border or the shadow of a control at its edge.
// The measure focuses each control of the screens of a new user, then reads each part at rest.
// Each screen is a soft check: one run names the cuts of all the screens.
for (const size of [
  { width: 1280, height: 900 },
  { width: 375, height: 812 },
]) {
  test(`no container cuts a focus ring at ${size.width} px`, async ({ page }) => {
    await page.setViewportSize(size);
    const slug = await signUpAndIn(page, newEmail(`rings${size.width}`));

    await page.goto(`/${slug}/dashboard`);
    await dismissOverlays(page);
    await expect(page.getByRole('heading').first()).toBeVisible();
    expect.soft(await measure(page), 'the page with the closed rail').toEqual([]);

    // At a phone width, the rail has no separator: a sheet takes its place.
    const separator = page.locator('[data-slot="sidebar-rail-separator"]');
    if (size.width >= 1280) await expect(separator).toBeVisible();
    if (await separator.isVisible()) {
      await separator.click();
      await expect(separator).toHaveAttribute('aria-expanded', 'true');
      expect.soft(await measure(page), 'the page with the open rail').toEqual([]);
      // The open rail covers the second sidebar, and the handle of that sidebar covers the
      // separator: the keyboard closes the rail.
      await separator.press('Enter');
      await expect(separator).toHaveAttribute('aria-expanded', 'false');
    }

    // The list of the widget kinds scrolls: down at 1280 px, to the side at 375 px. The offer of
    // the search tour covers the bottom of the screen.
    const notNow = page.getByRole('button', { name: 'Not now', exact: true });
    await notNow.waitFor({ timeout: 1000 }).catch(() => undefined);
    if (await notNow.isVisible()) await notNow.click();
    await page.getByRole('button', { name: 'Edit dashboard', exact: true }).click();
    await page.getByRole('button', { name: 'Add a widget, or drop one here', exact: true }).click();
    const widgetDialog = page.getByRole('dialog', { name: 'Add a widget' });
    await expect(widgetDialog.getByRole('button', { name: /^Sentence/ })).toBeVisible();
    expect
      .soft(
        await measure(page, { scope: '[data-slot="dialog-content"]' }),
        'the dialog "Add a widget"',
      )
      .toEqual([]);

    // Real keys go round the dialog, then back. At 375 px, the edges of the list of the kinds cut
    // some chips: the list moves, and each one shows its whole ring.
    // The measure before takes the focus off: the round starts from the first control.
    await widgetDialog.getByRole('button').first().focus();
    const round = [...Array<string>(30).fill('Tab'), ...Array<string>(30).fill('Shift+Tab')];
    const rings = await clippedWhileKeying(page, round, widgetDialog);
    expect.soft(rings.cuts, 'the keys in the dialog "Add a widget"').toEqual([]);
    expect.soft(rings.inside, 'the keys that kept the focus in the dialog').toBe(round.length);

    if (size.width === 375) {
      const kinds = widgetDialog.getByRole('list').last();
      const offset = () => kinds.evaluate(element => element.scrollLeft);

      const clicked = await firstCutChip(kinds);
      if (!clicked) throw new Error('no chip is partly in view at 375 px');
      const chip = kinds.getByRole('button').nth(clicked.index);
      await page.mouse.click(clicked.x, clicked.y);
      await expect(chip).toBeFocused();
      expect.soft(await offset(), 'the list after a click on a cut chip').toBe(0);

      await firstCutChip(kinds);
      await chip.evaluate(element => element.focus());
      await expect(chip).toBeFocused();
      expect.soft(await offset(), 'the list after a focus from a script').toBe(0);
    }
    await page.keyboard.press('Escape');
    await expect(widgetDialog).toBeHidden();

    await page.goto(`/${slug}/apps`);
    await dismissOverlays(page);
    await page.getByRole('button', { name: 'Add an app' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Name')).toBeVisible();
    const scope = '[data-slot="dialog-content"]';
    expect.soft(await measure(page, { scope }), 'the main screen of "Add an app"').toEqual([]);

    await dialog.getByRole('button', { name: 'Change the icon' }).click();
    await expect(dialog.getByRole('button', { name: 'Back' })).toBeVisible();
    expect.soft(await measure(page, { scope }), 'the second screen of "Add an app"').toEqual([]);

    // Real keys scroll the grid of the glyphs of the Icon tab: down past its four rows, then back
    // up. Each glyph that the keyboard brings into view shows its whole ring at the edge of the
    // grid. A new app shows the Avatar tab first.
    const iconTab = dialog.getByRole('tab', { name: 'Icon', exact: true });
    await iconTab.click();
    const glyph = dialog.getByRole('button', { name: 'container', exact: true });
    await expect(glyph).toBeVisible();
    await iconTab.focus();
    const keys = [...Array<string>(48).fill('Tab'), ...Array<string>(40).fill('Shift+Tab')];
    // The grid of the glyphs: the button of a glyph is in a cell of the grid.
    const grid = glyph.locator('xpath=../..');
    const { cuts, inside } = await clippedWhileKeying(page, keys, grid);
    expect.soft(cuts, 'the keys in the glyphs of "Add an app"').toEqual([]);
    // The first two Tabs go to the panel of the tab and to the search field, each other key to a
    // glyph.
    expect.soft(inside, 'the keys that gave the focus to a glyph').toBe(keys.length - 2);

    // With the motion on, the screen that slides back keeps its box at each frame.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const frames = secondScreenFrames(page);
    await dialog.getByRole('button', { name: 'Back' }).click();
    const boxes = await frames;
    expect(boxes[0].inert, 'the first frame is before the slide back').toBe(false);
    expect(
      boxes.some(frame => frame.inert),
      'a frame of the slide back',
    ).toBe(true);
    expect(
      boxes.map(frame => frame.box),
      'the box of the second screen at each frame',
    ).toEqual(boxes.map(() => boxes[0].box));
  });
}

// A control with no ring class shows the outline of the browser. Its computed width is 1 px, and it
// paints more: 2 px of room cut it, 4 px do not.
test('the measure counts the outline that the browser draws', async ({ page }) => {
  await page.setContent(`
    <div style="overflow: hidden; width: max-content; padding: 2px"><button>Cut</button></div>
    <div style="overflow: hidden; width: max-content; padding: 4px"><button>Whole</button></div>
  `);
  await page.keyboard.press('Shift');
  await page.getByRole('button', { name: 'Cut' }).focus();
  await expect(page.getByRole('button', { name: 'Cut' })).toHaveCSS('outline-style', 'auto');

  expect(await clippedParts(page)).toEqual([
    'focus: button "Cut": left 1 px ring, right 1 px ring, top 1 px ring, bottom 1 px ring, ' +
      'cut by div (overflow hidden/hidden)',
  ]);
});

// In the narrowest table, in French, no permission fits before the "+N" of some roles: the button is
// then alone in a line that clips. On a phone, the roles are cards.
test('the "+N" of the permissions of a role shows its whole ring in a table and in a card', async ({
  page,
  browser,
}) => {
  const slug = await signUpAndIn(page, newEmail('rings-roles'));
  const context = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    locale: 'fr',
    reducedMotion: 'reduce',
    storageState: await page.context().storageState(),
    viewport: { width: 1000, height: 812 },
  });
  const view = await context.newPage();
  await view.goto(`/${slug}/access/roles`);
  const more = view
    .getByRole('main')
    .getByRole('table')
    .getByRole('button', { name: /^\+\d+$/ });
  await expect(more.first()).toBeVisible();
  const alone = await more.evaluateAll(
    buttons => buttons.filter(button => !button.previousElementSibling).length,
  );
  expect(alone, 'the "+N" with no permission before them').toBeGreaterThan(0);

  // The ring is the solid outline of the base layer, not the one of the browser. The measure reads
  // that its four sides are whole.
  const index = await more.evaluateAll(buttons =>
    buttons.findIndex(button => !button.previousElementSibling),
  );
  await view.keyboard.press('Shift');
  await more.nth(index).focus();
  await expect(more.nth(index)).toHaveCSS('outline-style', 'solid');
  await expect(more.nth(index)).toHaveCSS('outline-width', '2px');
  expect(await measure(view, { scope: 'main table' }), 'the table of the roles').toEqual([]);

  await view.setViewportSize({ width: 375, height: 812 });
  const inCard = view.getByRole('article').getByRole('button', { name: /^\+\d+$/ });
  await expect(inCard.first()).toBeVisible();
  await view.keyboard.press('Shift');
  await inCard.first().focus();
  expect(await measure(view, { scope: 'main article' }), 'the cards of the roles').toEqual([]);

  // In a low window, the card of "+N" keeps 8 px from the edges: its list is cut, not its title or
  // its last line.
  await view.setViewportSize({ width: 1280, height: 420 });
  await expect(more.first()).toBeVisible();
  const count = await more.count();
  let cut = 0;
  for (let place = 0; place < count; place += 1) {
    const button = more.nth(place);
    const name = (await button.innerText()).trim();
    await button.focus();
    await expect(button).toHaveAttribute('aria-describedby', /.+/);
    const card = view.locator(`[id="${await button.getAttribute('aria-describedby')}"]`);
    await expect(card).toBeVisible();
    // The zoom of the card changes its box.
    const read = await card.evaluate(async element => {
      await Promise.all(element.getAnimations().map(animation => animation.finished));
      const box = element.getBoundingClientRect();
      const inside = (part?: Element | null) => {
        const { top, bottom } = part?.getBoundingClientRect() ?? { top: NaN, bottom: NaN };
        return top >= box.top && bottom <= box.bottom;
      };
      return {
        top: box.top,
        below: window.innerHeight - box.bottom,
        title: inside(element.querySelector('p')),
        lastLine: inside(element.querySelector('ul + p')),
        cut: !!element.querySelector('ul[data-cut]'),
      };
    });
    expect.soft(read.top, `${name}: above the card`).toBeGreaterThanOrEqual(7.5);
    expect.soft(read.below, `${name}: below the card`).toBeGreaterThanOrEqual(7.5);
    expect.soft(read, name).toMatchObject({ title: true, lastLine: true });
    if (read.cut) cut += 1;
  }
  expect(cut, 'the cards that are too high for the window').toBeGreaterThan(0);
  await context.close();
});

// A folded section of the projects is one line of chips that clips: a chip touches its left edge.
test('a folded section of the projects shows the whole ring of its chips', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const slug = await signUpAndIn(page, newEmail('rings-folded'));

  const createProject = async (name: string) => {
    await page.getByLabel('Project name').fill(name);
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.waitForURL(`**/${slug}/projects`);
  };
  await page.goto(`/${slug}/projects/new/regular`);
  await dismissOverlays(page);
  await page.getByLabel('Group', { exact: true }).click();
  await page.getByRole('option', { name: 'New group…' }).click();
  await page.getByLabel('Name of the new group').fill('Folded');
  await createProject('A first project with a long name');
  const section = page.getByRole('region', { name: 'Folded' });
  const group = await section.getAttribute('data-section');
  for (const name of ['A second project with a long name', 'A third project with a long name']) {
    await page.goto(`/${slug}/projects/new/regular?group=${group}`);
    await createProject(name);
  }

  await dismissOverlays(page);
  await section.getByRole('button', { name: /^Folded/, expanded: true }).click();
  const chips = section.locator('[data-chip]');
  await expect(chips).toHaveCount(3);
  const scope = `[data-section="${group}"]`;
  await expect(chips.last()).toBeVisible();
  expect.soft(await measure(page, { scope }), 'the folded section at 1280 px').toEqual([]);

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(section.locator('[data-more]')).toBeVisible();
  expect.soft(await measure(page, { scope }), 'the folded section at 375 px').toEqual([]);
});

// The cells of a row clip, and the frame of the members scrolls to the side on a phone.
test('the controls of a row show their whole ring, in a table and in a card', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const slug = await signUpAndIn(page, newEmail('rings-rows'));

  await page.goto(`/${slug}/projects/new/regular`);
  await dismissOverlays(page);
  await page.getByLabel('Project name').fill('Rows');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(`**/${slug}/projects`);
  await page.locator('[data-tour="project-card"]').click();
  await page.waitForURL(/\/projects\/[^/]+/);
  const project = new URL(page.url()).pathname;

  await page.goto(`${project}/create`);
  await page.getByLabel('Pipeline name').fill('rows');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.waitForURL(url => !url.pathname.endsWith('/create'));
  await page.getByRole('button', { name: 'Actions for rows' }).click();
  await page.getByRole('menuitem', { name: 'Triggers', exact: true }).click();
  await page.waitForURL(/\/triggers$/);
  const triggers = new URL(page.url()).pathname;
  await page.goto(`${triggers}/new`);
  await page.locator('#trigger-name').fill('A trigger with a long name that a row cuts');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.waitForURL(url => url.pathname === triggers);

  await page.goto(`${project}/secrets`);
  await page.getByRole('button', { name: 'New secret' }).first().click();
  const secretDialog = page.getByRole('dialog', { name: 'Create secret' });
  await secretDialog.getByLabel(/Secret name/).fill('ROWS_TOKEN');
  await secretDialog.getByLabel(/^Value/).fill('rows');
  await secretDialog.getByRole('button', { name: /^Create/ }).click();
  await expect(secretDialog).toBeHidden();

  const lists = [
    { name: 'pipelines', path: project, control: 'Actions for rows', first: 'Run rows' },
    { name: 'triggers', path: triggers, control: /^Actions for A trigger/, first: 'Copy' },
    { name: 'secrets', path: `${project}/secrets`, control: 'Actions for ROWS_TOKEN', first: 'Copy' },
    { name: 'members', path: `/${slug}/access/members`, control: /^Actions for /, first: undefined },
  ];
  for (const size of [
    { width: 1280, height: 900 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(size);
    for (const { name, path, control, first } of lists) {
      const at = `the ${name} at ${size.width} px`;
      await page.goto(path);
      await dismissOverlays(page);
      const row = page
        .getByRole('main')
        .locator('[data-part="data-table-row"], tbody tr, article[data-context-menu-target]')
        .filter({ has: page.getByRole('button', { name: control }) })
        .first();
      const last = row.getByRole('button', { name: control });
      await expect(last).toBeVisible();
      expect.soft(await measure(page, { scope: 'main' }), at).toEqual([]);

      // Real keys go through the row and back: the last control is out of view in a frame that
      // scrolls to the side.
      const start = first ? row.getByRole('button', { name: first, exact: true }) : last;
      await start.focus();
      const keys = [...Array<string>(4).fill('Shift+Tab'), ...Array<string>(6).fill('Tab')];
      const { cuts, inside } = await clippedWhileKeying(page, keys, row);
      expect.soft(cuts, `the keys in ${at}`).toEqual([]);
      expect.soft(inside, `the keys that kept the focus in ${at}`).toBeGreaterThan(0);
    }
  }
});

// The last control of a scroller, and a list that is taller than the window: the scroller needs
// room at its end, and a sticky list its own scroll.
test('the keyboard shows whole the last controls of a small window', async ({ page }) => {
  const slug = await signUpAndIn(page, newEmail('rings-small'));

  /** Presses `keys` from `start`: each ring shows whole, and the focus goes to `target`. */
  const reach = async (name: string, start: Locator, keys: string[], target: Locator) => {
    await start.focus();
    const { cuts, inside } = await clippedWhileKeying(page, keys, target);
    expect.soft(cuts, name).toEqual([]);
    expect.soft(inside, `${name}: the keys that gave the focus to the target`).toBeGreaterThan(0);
  };
  const open = async (path: string, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/${slug}/${path}`);
    await dismissOverlays(page);
  };

  await open('help/changelog', 1280, 420);
  const versions = page.getByRole('navigation', { name: 'Versions' });
  const links = versions.getByRole('link');
  await expect(links.first()).toBeVisible();
  const count = await links.count();
  const round = [
    ...Array<string>(count - 1).fill('Tab'),
    ...Array<string>(count - 1).fill('Shift+Tab'),
  ];
  await reach('the versions of the release notes', links.first(), round, versions);

  await open('dashboard', 1280, 320);
  const edit = page.getByRole('button', { name: 'Edit dashboard', exact: true });
  const scope = page.getByRole('combobox', { name: 'Scope' });
  await reach('the sidebar of the dashboard', edit, ['Shift+Tab'], scope);

  await open('projects/new', 375, 667);
  const regular = page.getByRole('link', { name: 'Start a regular project' });
  const github = page.getByRole('link', { name: 'Link a GitHub repository' });
  await reach('the page "New project"', regular, ['Tab'], github);

  await open('projects/new/regular', 375, 500);
  const project = page.getByLabel('Project name');
  const back = page.getByRole('link', { name: 'Back', exact: true });
  await reach('the page of a regular project', project, Array<string>(4).fill('Tab'), back);

  // The toolbar of the projects shows with one project.
  await project.fill('Rings');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.waitForURL(`**/${slug}/projects`);
  await open('projects', 375, 812);
  const display = page.locator('[data-part="project-density"]');
  const sort = page.getByRole('button', { name: /^Sort/ });
  await reach('the toolbar of the projects', display, ['Tab'], sort);
});
