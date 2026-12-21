/// <reference lib="dom" />
// A frame reader runs in the page: it reads the DOM types.
import { expect, test, type Page } from '@playwright/test';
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
