import { untrack } from 'svelte';
import type { MessageDescriptor } from '@lingui/core';
import { formMessages } from './form.messages.ts';
import { FormItemType, type FormItem, type FormValues } from './scylla-form.struct.ts';

export interface FormState<TId extends string> {
  readonly values: FormValues<TId>;
  /** A value is not the one that the form opened with. */
  readonly changed: boolean;
  /** A submit was tried: each wrong field shows its message. */
  readonly submitted: boolean;
  handleChange: (id: TId, value: string) => void;
  reset: () => void;
  /** The field lost the focus: the message of a wrong value shows from now on. */
  touch: (id: TId) => void;
  /**
   * The message of a touched field, or of any field after `validate()`. An empty field has none
   * before `validate()`: a person who leaves the form does not see it.
   */
  errorOf: (id: TId) => MessageDescriptor | undefined;
  /** Shows every message. True when there is none: the one check before a submit. */
  validate: () => boolean;
}

const initialValues = <TId extends string>(items: readonly FormItem<TId>[]): FormValues<TId> =>
  Object.fromEntries(items.map(item => [item.id, item.defaultValue ?? ''])) as FormValues<TId>;

/** A field that the person can fill: neither disabled nor read-only. */
export const isFillable = (item: FormItem): boolean =>
  !item.disabled && !(item.type === FormItemType.Input && item.readonly);

/**
 * Values, changes, reset and messages of a declarative form. `items` typed with
 * literal ids types `values` (`values.username`). `items` is a getter; the values
 * are seeded once, so what the user typed survives a change of the items.
 */
export const createFormState = <TId extends string>(
  items: () => readonly FormItem<TId>[],
): FormState<TId> => {
  let initial = $state.raw(initialValues(items()));
  let values = $state<FormValues<TId>>(untrack(() => initial));
  let touched = $state<readonly TId[]>([]);
  let submitted = $state(false);

  const isEmpty = (item: FormItem<TId>): boolean => (values[item.id] ?? '').trim().length === 0;

  const messageOf = (item: FormItem<TId>): MessageDescriptor | undefined => {
    if (!isFillable(item)) return undefined;
    const value = values[item.id] ?? '';
    // An empty optional field is never wrong.
    if (item.optional && value.length === 0) return undefined;

    const message = item.validate?.(value, values);
    if (message || item.optional) return message;
    if (isEmpty(item)) return formMessages.required;
    // Only inputs have a pattern; a select picks from a closed list.
    const matches =
      item.type !== FormItemType.Input ||
      !item.pattern ||
      new RegExp(item.pattern).test(value);
    return matches ? undefined : formMessages.notValid;
  };

  return {
    get values() {
      return values;
    },
    get changed() {
      return Object.entries(values).some(([id, value]) => value !== initial[id as TId]);
    },
    get submitted() {
      return submitted;
    },
    handleChange: (id: TId, value: string) => {
      values = { ...values, [id]: value };
    },
    reset: () => {
      initial = initialValues(items());
      values = initial;
      touched = [];
      submitted = false;
    },
    touch: (id: TId) => {
      if (!touched.includes(id)) touched = [...touched, id];
    },
    errorOf: (id: TId) => {
      const item = items().find(candidate => candidate.id === id);
      if (!item || (!submitted && (!touched.includes(id) || isEmpty(item)))) return undefined;
      return messageOf(item);
    },
    validate: () => {
      submitted = true;
      return items().every(item => messageOf(item) === undefined);
    },
  };
};
