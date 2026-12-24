/** The buttons of the row at the end of a form page, in order: the main action comes last. */
export const formActions = (): string[] =>
  [...document.querySelectorAll('[data-slot="form-actions"] :is(a, button)')].map(
    action => action.textContent?.trim() ?? '',
  );

/** The buttons of the header of the page: a form page has its main action at its end, not here. */
export const headerActions = (): string[] =>
  [...document.querySelectorAll('[data-slot="page-header"] button')].map(
    action => action.textContent?.trim() ?? '',
  );
