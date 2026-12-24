/// <reference lib="dom" />
// The measure runs in the page: it reads the DOM types.
import { expect, test, type Page } from '@playwright/test';
import { answer, message } from './false-answers.ts';
import { LONG, LONG_ID, makeLongNames } from './long-names.ts';
import { dismissOverlays } from './support.ts';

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
  const {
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
  } = await makeLongNames(page, browser);
  const alert = page.locator('[data-slot="alert-dialog-content"]');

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
    await dialog.getByText("'s last role in ").scrollIntoViewIfNeeded();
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
    await page.locator('tbody tr, article').getByRole('button', { name: LONG }).click();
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
