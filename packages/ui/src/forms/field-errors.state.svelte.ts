import type { MessageDescriptor } from '@lingui/core';
import { t } from '../i18n/lingui.adapter.svelte.ts';
import { focusFirstInvalid } from './focus-first-invalid.ts';

export interface FieldErrors<TId extends string> {
  /** The message of a field. Nothing before the first `check`, then it follows the values. */
  errorOf: (id: TId) => string | undefined;
  /** For the submit: shows the messages and focuses the first wrong field. True when none is wrong. */
  check: (root: HTMLElement | null | undefined) => boolean;
  /** Hides the messages until the next `check`. */
  reset: () => void;
}

/**
 * The messages of a form that is not a `ScyllaForm`. `errors` gives the message of each wrong
 * field, from the values as they are now, so a corrected field loses its message at once.
 */
export const createFieldErrors = <TId extends string>(
  errors: () => Partial<Record<TId, MessageDescriptor | false | null | undefined>>,
): FieldErrors<TId> => {
  let checked = $state(false);
  const current = $derived(errors());

  return {
    errorOf: id => {
      const message = checked && current[id];
      return message ? t(message) : undefined;
    },
    check: root => {
      if (!Object.values(current).some(Boolean)) return true;
      checked = true;
      if (root) void focusFirstInvalid(root);
      return false;
    },
    reset: () => {
      checked = false;
    },
  };
};
