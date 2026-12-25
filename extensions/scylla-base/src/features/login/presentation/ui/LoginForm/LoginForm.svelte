<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import {
    exit,
    fadeIn,
    FormItemType,
    ScyllaForm,
    SubmitButton,
    type FormLabelPart,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { loginPoints } from '@base/features/login/presentation/login.points.ts';
  import { withSignUpSource } from '@base/features/login/presentation/mappers/sign-up-source.mapper.ts';
  import { loginMessages } from '@base/features/login/presentation/messages/login.messages.ts';
  import { knownAddress } from '../known-address.state.svelte.ts';

  interface Props {
    handleSubmit: (identifier: string, password: string) => void;
    isPending?: boolean;
    /** The origin of a sign-up, for the link to the next page. */
    source?: string;
  }

  let { handleSubmit, isPending = false, source }: Props = $props();

  // Read one time: a new link sent from the part under the form must not change an open form.
  const opensWithAddress = knownAddress.value !== undefined;
  let address = $state(knownAddress.value);

  /** The address goes first: `restart` gives each field its first value again. */
  const forgetAddress = (restart: () => void): void => {
    knownAddress.forget();
    address = undefined;
    restart();
  };

  let wasPending = false;

  /**
   * The fields are off while the call runs, and a browser takes the focus off a field that goes
   * off. After a refusal, the person types the password again, unless the focus is elsewhere.
   */
  const returnFocus: Attachment = part => {
    if (wasPending && !isPending && document.activeElement === document.body) {
      part.closest('form')?.querySelector<HTMLInputElement>('#password')?.focus();
    }
    wasPending = isPending;
  };

  const items = $derived(
    loginPoints.fields.resolve([
      {
        id: 'identifier',
        label: t(loginMessages.identifier),
        placeholder: t(loginMessages.identifierPlaceholder),
        type: FormItemType.Input,
        inputType: 'text',
        autocomplete: 'username',
        defaultValue: address,
        labelEnd: opensWithAddress ? notYou : undefined,
      },
      {
        id: 'password',
        label: t(loginMessages.password),
        placeholder: t(loginMessages.passwordPlaceholder),
        type: FormItemType.Input,
        inputType: 'password',
        autocomplete: 'current-password',
      },
    ]),
  );
</script>

<!-- The invisible copy keeps the place of the text: the label wraps the same without the button. -->
{#snippet notYou({ value, isPending: pending, restart }: FormLabelPart)}
  <span class="grid shrink-0 text-sm leading-snug whitespace-nowrap">
    <span class="invisible col-start-1 row-start-1" aria-hidden="true">
      {t(loginMessages.notYou)}
    </span>
    {#if address !== undefined && value === address}
      <!-- The click area ends at the field, and is higher on a touch screen. -->
      <button
        type="button"
        disabled={pending}
        aria-label={t(loginMessages.notYouLabel)}
        onclick={() => forgetAddress(restart)}
        class="relative col-start-1 row-start-1 cursor-pointer text-muted-foreground underline-offset-4 after:absolute after:-inset-x-2 after:-top-2 after:-bottom-1 hover:text-foreground hover:underline disabled:pointer-events-none disabled:opacity-50 pointer-coarse:after:-top-6"
        in:fadeIn
        out:exit
      >
        {t(loginMessages.notYou)}
      </button>
    {/if}
  </span>
{/snippet}

<ScyllaForm
  {items}
  class="gap-4"
  onSubmit={values => handleSubmit(values.identifier, values.password)}
  {isPending}
  autofocus={opensWithAddress ? 'password' : true}
>
  {#snippet footer({ isPending: pending })}
    <!-- Right under the password field. -->
    <div class="-mt-2 flex justify-center" {@attach returnFocus}>
      <a
        href={withSignUpSource('/forgot-password', source)}
        class="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {t(loginMessages.forgotPassword)}
      </a>
    </div>
    <SubmitButton class="mt-2 w-full" label={t(loginMessages.submit)} {pending} />
  {/snippet}
</ScyllaForm>
