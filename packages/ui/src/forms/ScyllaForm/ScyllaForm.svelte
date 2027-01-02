<script lang="ts" generics="TId extends string">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import {
    Field,
    FieldGroup,
    FieldLabel,
    Input,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Textarea,
  } from '../../primitives/index.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import PasswordInput from '../../controls/PasswordInput/PasswordInput.svelte';
  import SubmitButton from '../../controls/SubmitButton/SubmitButton.svelte';
  import FieldMessage from '../FieldMessage/FieldMessage.svelte';
  import { focusFirstInvalid } from '../focus-first-invalid.ts';
  import { createFormState, isFillable } from '../form.state.svelte.ts';
  import { scyllaFormMessages as messages } from './scylla-form.messages.ts';
  import { FormItemType, type FormItem, type FormValues } from '../scylla-form.struct.ts';

  /** What a snippet knows of the form: a wrong field of its own shows its message once `submitted`. */
  interface FormPart {
    submitted: boolean;
    isPending: boolean;
  }

  interface Props {
    items: readonly FormItem<TId>[];
    class?: string;
    onSubmit: (values: FormValues<TId>) => void;
    isPending?: boolean;
    /** A field before the items that is not text or a choice, e.g. an `IconField`. */
    leading?: Snippet<[FormPart]>;
    /** A field after the items that is not text or a choice of plain labels, e.g. a group picker. */
    trailing?: Snippet<[FormPart]>;
    footer?: Snippet<[FormPart]>;
    /**
     * False: a field of `leading`, `trailing` or `footer` is wrong, and the form does not submit.
     * That field shows its message once `submitted`, with `aria-invalid` or `data-invalid`.
     */
    extraValid?: boolean;
    buttonLabel?: string;
    /**
     * Messages from the server, shown under their field when the field has no message of its own.
     * They tell about the values of the last submit: a message leaves when its field changes.
     */
    errors?: Partial<Record<NoInfer<TId>, string>>;
    /** Each time a field takes a new value, or gets its first one back: does the form hold a change? */
    onChanged?: (changed: boolean) => void;
    /**
     * The first field takes the focus at the mount. Off on a page with several forms. An id: this
     * field takes it, also from the page that leaves.
     */
    autofocus?: boolean | NoInfer<TId>;
  }

  let {
    items,
    class: className,
    onSubmit,
    isPending = false,
    leading,
    trailing,
    footer,
    extraValid = true,
    buttonLabel,
    errors,
    onChanged,
    autofocus = true,
  }: Props = $props();

  const form = createFormState(() => items);
  $effect(() => onChanged?.(form.changed));
  /** The values of the last submit. */
  let sent = $state.raw<FormValues<TId> | null>(null);

  const errorOf = (id: TId): string | undefined => {
    const message = form.errorOf(id);
    if (message) return t(message);
    return sent?.[id] === form.values[id] ? errors?.[id] : undefined;
  };

  const isRequired = (item: FormItem<TId>): boolean => isFillable(item) && !item.optional;
  const isOptional = (item: FormItem<TId>): boolean => isFillable(item) && !!item.optional;

  /** A part before or after the items holds a field too. */
  const hasOneField = $derived(items.length === 1 && !leading && !trailing);

  /** Before the fields: whether they are all required, or which ones are not. */
  const requiredNotice = $derived.by(() => {
    if (hasOneField || !items.some(isRequired)) return undefined;
    return items.some(isOptional)
      ? messages.requiredExceptOptional
      : messages.allRequired;
  });

  const describedBy = (item: FormItem<TId>, error: string | undefined): string | undefined =>
    [item.description && `${item.id}-description`, error && `${item.id}-error`]
      .filter(Boolean)
      .join(' ') || undefined;

  let element: HTMLFormElement;
  const part = $derived<FormPart>({ submitted: form.submitted, isPending });

  const focusField = (root: HTMLElement, id: string, options?: FocusOptions): void =>
    root.querySelector<HTMLElement>(`[id="${id}"]`)?.focus(options);

  /**
   * The `autofocus` of Svelte acts only while nothing has the focus. The page that leaves is still
   * in the document, with the link that the person clicked.
   */
  const focusAtMount: Attachment<HTMLFormElement> = root =>
    untrack(() => {
      if (typeof autofocus === 'string') focusField(root, autofocus);
    });

  const restart = (id: TId): void => {
    form.reset();
    sent = null;
    focusField(element, id, { preventScroll: true });
  };

  /** What had the focus at the last submit: the field, after Enter. */
  let submittedFrom: Element | null = null;

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (isPending) return;
    // First `validate`: it shows the messages, also when only the extra part is wrong.
    if (form.validate() && extraValid) {
      submittedFrom = document.activeElement;
      sent = form.values;
      onSubmit(form.values);
    } else void focusFirstInvalid(element);
  };

  // The fields are off while the call runs: a refused one takes the focus back at the answer.
  const refused = $derived(!isPending && items.some(item => sent && errors?.[item.id]));
  $effect(() => {
    if (refused) void focusFirstInvalid(element);
  });

  /**
   * A browser takes the focus off a field that goes off: with no refused field, it goes back to the
   * field of the submit. Not when the focus is elsewhere, also by the page of the form (after the
   * `tick`), and not in a dialog that closes.
   */
  const returnFocus = async (): Promise<void> => {
    await tick();
    if (refused || document.activeElement !== document.body) return;
    if (!(submittedFrom instanceof HTMLElement) || submittedFrom.closest('[data-state="closed"]')) return;
    submittedFrom.focus({ preventScroll: true });
  };
  $effect(() => {
    if (!isPending) void returnFocus();
  });
</script>

{#snippet label(item: FormItem<TId>, className?: string)}
  <FieldLabel for={item.id} class={className}>
    {item.label}
    {#if isOptional(item)}
      <span class="font-normal text-muted-foreground">{t(messages.optional)}</span>
    {/if}
  </FieldLabel>
{/snippet}

<!-- `novalidate`: the form checks its values itself, with translated messages. -->
<form
  bind:this={element}
  novalidate
  onsubmit={handleSubmit}
  class="space-y-4"
  {@attach focusAtMount}
>
  <FieldGroup class={className}>
    {#if requiredNotice}
      <p class="text-xs text-muted-foreground" data-testid="required-notice">
        {t(requiredNotice)}
      </p>
    {/if}
    {@render leading?.(part)}
    {#each items as item, index (item.id)}
      {@const error = errorOf(item.id)}
      {@const required = isRequired(item) ? 'true' : undefined}
      <Field class="gap-1">
        {#if item.labelEnd}
          <!-- Beside the label, not in it: the part is not in the name of the field. -->
          <div class="flex items-baseline justify-between gap-3">
            {@render label(item, 'min-w-0')}
            {@render item.labelEnd({
              value: form.values[item.id],
              isPending,
              restart: () => restart(item.id),
            })}
          </div>
        {:else}
          {@render label(item)}
        {/if}

        {#if item.type === FormItemType.Input}
          {#if item.inputType === 'password'}
            <PasswordInput
              id={item.id}
              autocomplete={item.autocomplete}
              readonly={item.readonly}
              disabled={isPending || item.disabled}
              placeholder={item.placeholder}
              class={item.class}
              autofocus={autofocus === true && index === 0}
              aria-required={required}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={describedBy(item, error)}
              value={form.values[item.id]}
              oninput={event => form.handleChange(item.id, event.currentTarget.value)}
              onblur={() => form.touch(item.id)}
            />
            {:else}
            <Input
              id={item.id}
              type={item.inputType}
              inputmode={item.inputmode}
              autocomplete={item.autocomplete}
              readonly={item.readonly}
              disabled={isPending || item.disabled}
              placeholder={item.placeholder}
              class={item.class}
              autofocus={autofocus === true && index === 0}
              aria-required={required}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={describedBy(item, error)}
              value={form.values[item.id]}
              oninput={event => form.handleChange(item.id, event.currentTarget.value)}
              onblur={() => form.touch(item.id)}
            />
            {/if}
        {:else if item.type === FormItemType.Textarea}
          {@const length = form.values[item.id].length}
          <Textarea
            id={item.id}
            disabled={isPending || item.disabled}
            placeholder={item.placeholder}
            class={item.class}
            maxlength={item.maxLength}
            minRows={item.minRows}
            maxRows={item.maxRows}
            autofocus={autofocus === true && index === 0}
            aria-required={required}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy(item, error)}
            value={form.values[item.id]}
            oninput={event => form.handleChange(item.id, event.currentTarget.value)}
            onblur={() => form.touch(item.id)}
          />
          <!-- Near the limit only: 80 % and more. -->
          {#if item.maxLength && length >= item.maxLength * 0.8}
            <p
              class="text-right text-xs tabular-nums {length >= item.maxLength
                ? 'text-destructive'
                : 'text-muted-foreground'}"
              data-testid="{item.id}-counter"
            >
              {length} / {item.maxLength}
            </p>
          {/if}
        {:else}
          <!-- Not `bind:value`: the form state owns the value, reset and validity. -->
          <Select
            type="single"
            value={form.values[item.id]}
            items={item.options}
            onValueChange={value => form.handleChange(item.id, value)}
            disabled={isPending || item.disabled}
          >
            <SelectTrigger
              id={item.id}
              class={item.class ?? 'w-full'}
              aria-required={required}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={describedBy(item, error)}
            >
              <SelectValue placeholder={item.placeholder} />
            </SelectTrigger>
            <SelectContent>
              {#each item.options as option (option.value)}
                <SelectItem value={option.value} label={option.label}>{option.label}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        {/if}

        {#if item.description}
          <p id="{item.id}-description" class="text-xs text-muted-foreground">
            {item.description}
          </p>
        {/if}
        <FieldMessage id="{item.id}-error" message={error} />
      </Field>
    {/each}
    {@render trailing?.(part)}
  </FieldGroup>

  {#if footer}
    {@render footer(part)}
  {:else}
    <div class="mt-8 flex justify-end">
      <SubmitButton label={buttonLabel ?? ''} pending={isPending} />
    </div>
  {/if}
</form>
