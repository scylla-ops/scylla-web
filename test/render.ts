import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { createRawSnippet, type Snippet } from 'svelte';
import { QueryClient } from '@tanstack/query-core';
import {
  installWidgetInjectionsForTest,
  setDependencyRegistry,
  setWidgetInjectionRegistry,
  type DomainRegistry,
  setQueryClient,
  type WidgetInjection,
} from '@scylla/core-sdk';

/** No provider is needed: these helpers install the per-test state. The empty `en` catalog renders the English source. */

export { render };

/** Module state: restore it after the test. */
export const withRegistry = (registry: DomainRegistry): (() => void) => {
  setDependencyRegistry(registry);
  return () => setDependencyRegistry(null);
};

/**
 * Installs these widget injections, so a component under test can render with fake
 * contributions. It does not re-run the owner/dependency checks of `loadExtensions` (a single
 * component has no extension list to check them against) — that full validation is exercised by
 * `packages/core/src/loader/__test__/merge-widget-injections.test.ts` and by the app-level test
 * that loads the real extensions together. Restore it after the test.
 */
export const withWidgetInjections = (
  injections: Readonly<Record<string, WidgetInjection>>,
): (() => void) => {
  installWidgetInjectionsForTest(injections);
  return () => setWidgetInjectionRegistry(null);
};

/** A fresh cache with `retry: false`, or a failing query retries until the test times out. Restore it after the test. */
export const withQueryClient = (): { queryClient: QueryClient; restore: () => void } => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  setQueryClient(queryClient);

  return {
    queryClient,
    restore: () => {
      queryClient.clear();
      setQueryClient(null);
    },
  };
};

/**
 * Call it after opening a dialog, before typing: bits-ui moves the focus
 * asynchronously and would cut a `user.type()` in the middle.
 */
export const focusSettled = async (): Promise<void> => {
  // A macrotask, not `waitFor`: its checks can all land inside one task.
  const tick = async () => {
    await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
    await new Promise(resolve => setTimeout(resolve, 0));
  };

  await tick();
  let previous = document.activeElement;
  await tick();

  while (document.activeElement !== previous) {
    previous = document.activeElement;
    await tick();
  }
};

/** A text `children` snippet, with a single root as `createRawSnippet` requires. */
export const textSnippet = (text: string): Snippet =>
  createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

/**
 * Finds an element in a bits-ui floating layer. jsdom leaves the layer
 * `visibility: hidden`, so the role query needs `hidden: true` and the name is
 * compared against the text. Still query by role.
 */
/** Derived: `@testing-library/dom` is not a direct dependency. */
type RoleMatcher = Parameters<typeof screen.findAllByRole>[0];

export const findFloating = async (role: RoleMatcher, name?: string): Promise<HTMLElement> => {
  const candidates = await screen.findAllByRole(role, { hidden: true });
  const matches =
    name === undefined
      ? candidates
      : candidates.filter(element => element.textContent?.trim() === name);

  if (matches.length !== 1) {
    const described = name === undefined ? String(role) : `${String(role)} named "${name}"`;
    throw new Error(`Expected exactly one ${described} in a floating layer, found ${matches.length}`);
  }

  return matches[0];
};

/** Right-clicks an element, then gives the label of each item of its context menu. */
export const openContextMenu = async (element: Element): Promise<(string | undefined)[]> => {
  await fireEvent.contextMenu(element, { clientX: 40, clientY: 40 });
  const items = within(await findFloating('menu')).getAllByRole('menuitem', { hidden: true });
  return items.map(item => item.textContent?.trim());
};

export const findTooltip = (): Promise<HTMLElement> => findFloating('tooltip');

export const queryTooltip = (): HTMLElement | null =>
  screen.queryByRole('tooltip', { hidden: true });

/**
 * Ends each Svelte transition that runs. The stub of `element.animate()` (`test/setup.ts`) never
 * ends by itself, so an element that leaves stays in the document until this call.
 */
export const endTransitions = (): void => {
  const stub = Reflect.get(Element.prototype, 'animate') as {
    mock?: { results: { value?: { finish?: () => void } }[] };
  };
  for (const { value } of stub.mock?.results ?? []) value?.finish?.();
};

/** The elements whose hint (`data-hint`) is this text: `HintHost` shows it, no test needs to hover. */
export const getAllByHint = (hint: string, within: HTMLElement = document.body): HTMLElement[] => {
  const found = [...within.querySelectorAll<HTMLElement>('[data-hint]')].filter(
    element => element.dataset.hint === hint,
  );
  if (found.length === 0) throw new Error(`No element has the hint "${hint}".`);
  return found;
};

export const getByHint = (hint: string, within?: HTMLElement): HTMLElement => {
  const found = getAllByHint(hint, within);
  if (found.length > 1) throw new Error(`${found.length} elements have the hint "${hint}".`);
  return found[0];
};

export const queryByHint = (hint: string, within: HTMLElement = document.body): HTMLElement | null =>
  [...within.querySelectorAll<HTMLElement>('[data-hint]')].find(
    element => element.dataset.hint === hint,
  ) ?? null;
