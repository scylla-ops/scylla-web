import { expect, test } from '@playwright/test';
import { clippedParts } from './clipped.ts';
import { dismissOverlays, newEmail, signUpAndIn } from './support.ts';

// A container that clips cuts the focus ring, the border or the shadow of a control at its edge.
// The measure focuses each control of the screens of a new user, then reads each part at rest.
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
    expect(await clippedParts(page), 'the page with the closed rail').toEqual([]);

    const separator = page.getByRole('button', { name: 'Toggle Sidebar' });
    if (await separator.isVisible()) {
      await separator.click();
      await expect(separator).toHaveAttribute('aria-expanded', 'true');
      expect(await clippedParts(page), 'the page with the open rail').toEqual([]);
    }

    await page.goto(`/${slug}/apps`);
    await dismissOverlays(page);
    await page.getByRole('button', { name: 'Add an app' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Name')).toBeVisible();
    expect(
      await clippedParts(page, { scope: '[role=dialog]' }),
      'the main screen of "Add an app"',
    ).toEqual([]);

    await dialog.getByRole('button', { name: 'Change the icon' }).click();
    await expect(dialog.getByRole('button', { name: 'Back' })).toBeVisible();
    expect(
      await clippedParts(page, { scope: '[role=dialog]' }),
      'the second screen of "Add an app"',
    ).toEqual([]);
  });
}
