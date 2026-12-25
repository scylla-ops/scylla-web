import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, mailLink, newEmail, signIn, signUp, signUpAndIn } from './support.ts';

const emailField = (page: Page) => page.getByLabel('Email or username');
const passwordField = (page: Page) => page.getByLabel('Password', { exact: true });

/** Where the browser could keep an address: the URL, the history, the storages and the cookies. */
const keptByTheBrowser = async (page: Page): Promise<string> =>
  JSON.stringify([
    await page.evaluate(() => [
      window.location.href,
      window.history.state,
      { ...window.localStorage },
      { ...window.sessionStorage },
    ]),
    await page.context().cookies(),
  ]);

test('a new person signs up, verifies the email and signs in to a personal workspace', async ({
  page,
}) => {
  const slug = await signUpAndIn(page, newEmail('ada'));

  expect(slug).not.toBe('');
  await expect(page.getByRole('button', { name: 'Projects' })).toBeVisible();
});

test('a reload keeps the session: the cookie gives a new access token', async ({ page }) => {
  const email = newEmail('eve');
  const slug = await signUpAndIn(page, email);

  await page.goto(`/${slug}/projects`);
  await page.reload();

  await expect(page).toHaveURL(new RegExp(`/${slug}/projects$`));
});

test('a wrong password shows the refusal and keeps the user on the sign-in page', async ({
  page,
}) => {
  const email = newEmail('bob');
  await signUpAndIn(page, email);
  await page.context().clearCookies();

  await page.goto('/login');
  await page.getByLabel('Email or username').fill(email);
  await passwordField(page).fill(`${PASSWORD}-wrong`);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByText('Incorrect email or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('sign-out closes the session on the server', async ({ page }) => {
  const email = newEmail('ida');
  await signUpAndIn(page, email);

  await page.getByRole('button', { name: /Ada Lovelace/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.waitForURL(/\/login/);
  await page.goto('/');

  await expect(page).toHaveURL(/\/login/);
  // The account still works: only the session ended.
  await signIn(page, email);
});

test('after the confirmation of the account, the sign-in page asks for the password only', async ({
  page,
}) => {
  const email = newEmail('joan');
  await signUp(page, email);

  await page.getByRole('link', { name: 'Sign in' }).click();

  await expect(emailField(page)).toHaveValue(email);
  await expect(passwordField(page)).toBeFocused();
  const kept = await keptByTheBrowser(page);
  for (const address of [email, encodeURIComponent(email)]) expect(kept).not.toContain(address);
  await page.keyboard.type(`${PASSWORD}-wrong`);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Incorrect email or password.')).toBeVisible();
  await expect(emailField(page)).toHaveValue(email);
  await expect(passwordField(page)).toBeFocused();
  await passwordField(page).fill(PASSWORD);
  await page.keyboard.press('Enter');
  await page.waitForURL(url => !url.pathname.startsWith('/login'));
});

test('"Not you?" empties the sign-in form, and the app forgets the address', async ({ page }) => {
  const email = newEmail('kay');
  await signUp(page, email);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(passwordField(page)).toBeFocused();
  await page.keyboard.type(PASSWORD);

  await page.getByRole('button', { name: 'Not you?' }).click();

  await expect(emailField(page)).toHaveValue('');
  await expect(emailField(page)).toBeFocused();
  await expect(passwordField(page)).toHaveValue('');
  await expect(page.getByText('Fill in this field.')).toHaveCount(0);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByRole('link', { name: 'Back to sign in' }).click();
  await expect(emailField(page)).toHaveValue('');
});

test('a used link gives no address, and offers a new link', async ({ page }) => {
  const email = newEmail('lea');
  await signUp(page, email);
  // A full load: the tab forgets what the first use of the link told it.
  await page.goto('/login');

  await page.goto(await mailLink(email, 'verify-email'));

  await expect(page.getByRole('alert')).toContainText('This link is no longer valid');
  await expect(page.getByRole('button', { name: 'Send the link again' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to sign in' }).click();
  await expect(emailField(page)).toHaveValue('');
});
