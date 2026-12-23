/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { newEmail, signUpAndIn } from './support.ts';

/** The placeholder, and the room that the field gives to its text at rest, in px. */
const measure = async (field: Locator) => {
  await expect(field).toBeVisible();
  return field.evaluate(async element => {
    await document.fonts.ready;
    const input = element as HTMLInputElement;
    // `scrollWidth` does not count a placeholder. The same text as a value has the same font and the
    // same box, thus it gives the real cut: it also counts what the browser puts in the field. No
    // event goes to the app, and the padding of the empty field stays.
    const { paddingRight } = getComputedStyle(input);
    input.style.paddingRight = paddingRight;
    input.value = input.placeholder;
    const { scrollWidth, clientWidth } = input;
    input.value = '';
    input.style.paddingRight = '';
    return {
      lang: document.documentElement.lang,
      text: input.placeholder,
      scrollWidth,
      clientWidth,
    };
  });
};

/** An empty list from the marketplace, which a local server does not have. */
const emptyMarketplace = (page: Page) =>
  page.route(/\/ListPackages$/, route => {
    const trailer = 'grpc-status:0\r\n';
    const message = [0, 0, 0, 0, 0];
    const body = Buffer.from([...message, 0x80, 0, 0, 0, trailer.length, ...Buffer.from(trailer)]);
    return route.fulfill({
      contentType: 'application/grpc-web-text',
      body: body.toString('base64'),
    });
  });

const TEXTS = {
  en: { edit: 'Edit dashboard', add: 'Add a widget, or drop one here' },
  fr: { edit: 'Modifier le tableau de bord', add: 'Ajoutez un widget, ou déposez-en un ici' },
};

// A placeholder that is too long has no ellipsis while the field has the focus: the browser cuts it
// in a letter.
// A new user has no second sidebar with a search and no search in the menu of the workspaces.
test('each placeholder of a narrow search field fits its field', async ({ page, browser }) => {
  const slug = await signUpAndIn(page, newEmail('placeholders'));
  // The offer of the search tour covers the dashboard. The account keeps the answer.
  const notNow = page.getByRole('button', { name: 'Not now', exact: true });
  await notNow.waitFor({ timeout: 5000 }).catch(() => undefined);
  if (await notNow.isVisible()) await notNow.click();
  let storageState = await page.context().storageState();

  for (const locale of ['en', 'fr'] as const) {
    for (const width of [1280, 375]) {
      const context = await browser.newContext({
        baseURL: new URL(page.url()).origin,
        locale,
        reducedMotion: 'reduce',
        storageState,
        viewport: { width, height: 900 },
      });
      const view = await context.newPage();
      const texts = TEXTS[locale];
      const fits = async (field: Locator, place: string) => {
        const { lang, text, scrollWidth, clientWidth } = await measure(field);
        expect(lang).toBe(locale);
        expect
          .soft(scrollWidth, `${place}, ${locale}, ${width} px: "${text}"`)
          .toBeLessThanOrEqual(clientWidth);
      };

      await emptyMarketplace(view);
      for (const path of ['projects', 'library', 'marketplace']) {
        await view.goto(`/${slug}/${path}`);
        await fits(view.getByRole('main').getByRole('searchbox').first(), path);
      }

      // At a phone width, the two fields of the dashboard do not show.
      if (width === 1280) {
        await view.goto(`/${slug}/dashboard`);
        // A click on "Edit dashboard" before the widgets load opens the panel only, not the editor.
        await view.waitForLoadState('networkidle');
        await view.getByRole('button', { name: texts.edit, exact: true }).click();
        const panel = view.locator('[data-slot="dashboard-panel"]');
        await fits(panel.getByRole('searchbox'), 'the panel of the dashboard');
        await view.getByRole('button', { name: texts.add, exact: true }).click();
        await fits(view.getByRole('dialog').getByRole('searchbox'), '"Add a widget"');
      }
      // The session gets new cookies while it lives: the next context needs the last ones.
      storageState = await context.storageState();
      await context.close();
    }
  }
});
