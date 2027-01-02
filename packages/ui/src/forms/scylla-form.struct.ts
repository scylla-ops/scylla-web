import type { MessageDescriptor } from '@lingui/core';
import type { Snippet } from 'svelte';
import type { HTMLInputAttributes } from 'svelte/elements';

export enum FormItemType {
  Input = 'input',
  Select = 'select',
  Textarea = 'textarea',
}

export type FormInput = {
  type: FormItemType.Input;
  inputType: 'text' | 'password' | 'email' | 'tel';
  pattern?: string;
  autocomplete?: HTMLInputAttributes['autocomplete'];
  /** The keys of a phone: `numeric` for a whole number, with `inputType: 'text'`. */
  inputmode?: HTMLInputAttributes['inputmode'];
  readonly?: boolean;
};

export type FormTextarea = {
  type: FormItemType.Textarea;
  /** The most characters. A counter shows near the limit. */
  maxLength?: number;
  /** The height at rest, in lines (3 by default). */
  minRows?: number;
  /** The height where the text scrolls, in lines (8 by default). */
  maxRows?: number;
};

export type SelectOption = {
  label: string;
  value: string;
};

export type FormSelect = {
  type: FormItemType.Select;
  options: SelectOption[];
};

/** What the part at the end of a label knows of its field and of the form. */
export type FormLabelPart = {
  /** The value of the field now. */
  value: string;
  isPending: boolean;
  /**
   * The form starts again: each field takes its `defaultValue`, no message shows, and this field
   * takes the focus. Remove a `defaultValue` before the call. It is synchronous: a phone opens its
   * keyboard only for a focus in the event of the person.
   */
  restart: () => void;
};

export type FormItemBase<TId extends string = string> = {
  label: string;
  placeholder?: string;
  id: TId;
  class?: string;
  disabled?: boolean;
  optional?: boolean;
  defaultValue?: string;
  /** A hint under the field. */
  description?: string;
  /** At the end of the row of the label, beside it: an action on the value. */
  labelEnd?: Snippet<[FormLabelPart]>;
  /**
   * The message of a wrong value, or `undefined`. The form shows it when the field loses the
   * focus or when a submit is tried, and does not submit while there is one.
   */
  validate?: (value: string, values: FormValues<TId>) => MessageDescriptor | undefined;
};

export type FormItem<TId extends string = string> = FormItemBase<TId> & (FormInput | FormSelect | FormTextarea);

/** One string per item id. `TId` comes from the `items`, so a typo is a type error. */
export type FormValues<TId extends string = string> = Record<TId, string>;
