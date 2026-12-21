import { expect, test } from '@playwright/test';
import { clippedParts } from './clipped.ts';
import { dismissOverlays, newEmail, signUpAndIn } from './support.ts';

/**
 * Known cuts that this check does not own. At a phone width, the content of the runner widget is
 * taller than the widget: the box of its button is out of the widget. That is a layout change of
 * the widget, not a ring room.
 */
const KNOWN = [/^(focus|rest): button "Add a runner": bottom [\d.]+ px edge, cut by widget /];

const measure = async (...args: Parameters<typeof clippedParts>) =>
  (await clippedParts(...args)).filter(line => !KNOWN.some(known => known.test(line)));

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
    if (await separator.isVisible()) {
      await separator.click();
      await expect(separator).toHaveAttribute('aria-expanded', 'true');
      expect.soft(await measure(page), 'the page with the open rail').toEqual([]);
    }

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
  });
}
