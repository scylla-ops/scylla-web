import { expect, type Browser, type Page } from '@playwright/test';
import { dismissOverlays, mailLink, newEmail, signIn, signUp, signUpAndIn } from './support.ts';

/** A name with no place to break: the widest letter, 50 times. */
export const LONG = 'W'.repeat(50);
/** The same for a fragment, whose name takes lowercase letters only. */
export const LONG_ID = 'w'.repeat(50);
/** The local part of an address: 36 letters, a plus sign and the 13 digits of the time. */
const LONG_LOCAL_PART = 36;

/**
 * Signs up, then makes a workspace where each name is one long word: a second person who accepts
 * an invitation, a project with a pipeline and a secret, an app, a role and a fragment. Gives the
 * paths of the pages, and the helpers that open their dialogs.
 */
export const makeLongNames = async (page: Page, browser: Browser) => {
  await signUpAndIn(page, newEmail('w'.repeat(LONG_LOCAL_PART)), LONG);

  /** The second person of the workspace. */
  const person = `G${LONG.slice(1)}`;
  const guest = newEmail('g'.repeat(LONG_LOCAL_PART));

  // The offer of the search tour is a dialog too.
  const dialog = page.locator('[data-slot="dialog-content"]');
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

  return {
    slug,
    person,
    guest,
    members,
    roles,
    project,
    editor,
    app,
    fragment,
    dialog,
    button,
    menuItem,
    openSaveFragment,
  };
};
