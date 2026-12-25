<script lang="ts">
  import { ErrorState, FormItemType, ScyllaForm, SubmitButton, type FormItem } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button } from '@scylla/ui/primitives';
  import {
    checkDisplayName,
    checkEmail,
    checkNewPassword,
    checkPasswordConfirmation,
  } from '@shared/utils/account-validation.ts';
  import { SignUpState } from './sign-up.state.svelte.ts';
  import AuthLayout from '@shared/presentation/ui/layout/AuthLayout/AuthLayout.svelte';
  import { LegalFooter } from '@platform/legal';
  import { signUpMessages } from '@base/features/login/presentation/messages/sign-up.messages.ts';
  import { termsMessages } from '@base/features/login/presentation/messages/terms.messages.ts';
  import { arrival } from '../ArrivalOverlay/arrival.state.svelte.ts';
  import { linkSlot } from '@base/features/login/presentation/presenters/linked-text.presenter.ts';
  import { termsChangedText } from '@base/features/login/presentation/presenters/terms.presenter.ts';
  import LinkedText from '../LinkedText/LinkedText.svelte';
  import ResendVerification from '../ResendVerification/ResendVerification.svelte';
  import SignInProviders from '../SignInProviders/SignInProviders.svelte';
  import TermsCheckbox from '../TermsCheckbox/TermsCheckbox.svelte';

  // Built during initialisation: it reads the invitation of the link, and its mutation needs an owner.
  const state = new SignUpState();

  /** The refusal of the server wins: it says why the box lost its tick. */
  const termsError = (submitted: boolean): string | undefined => {
    if (state.termsRefusal) return termsChangedText(state.termsRefusal, true);
    return submitted && !state.termsAnswered ? t(termsMessages.acceptToContinue) : undefined;
  };

  type Ids = 'displayName' | 'email' | 'password' | 'confirmPassword';

  const items: readonly FormItem<Ids>[] = $derived([
    {
      id: 'displayName',
      label: t(signUpMessages.displayName),
      placeholder: t(signUpMessages.displayNamePlaceholder),
      type: FormItemType.Input,
      inputType: 'text',
      autocomplete: 'name',
      validate: checkDisplayName,
    },
    {
      id: 'email',
      label: t(signUpMessages.email),
      placeholder: t(signUpMessages.emailPlaceholder),
      type: FormItemType.Input,
      inputType: 'email',
      autocomplete: 'email',
      validate: checkEmail,
    },
    {
      id: 'password',
      label: t(signUpMessages.password),
      type: FormItemType.Input,
      inputType: 'password',
      autocomplete: 'new-password',
      validate: checkNewPassword,
    },
    {
      id: 'confirmPassword',
      label: t(signUpMessages.confirmPassword),
      type: FormItemType.Input,
      inputType: 'password',
      autocomplete: 'new-password',
      validate: (value, values) => checkPasswordConfirmation(value, values.password),
    },
  ]);
</script>

<!-- The legal links that the operator turned on, at the bottom of the frame. -->
{#snippet legalFooter()}
  <LegalFooter class="pt-6" />
{/snippet}

<AuthLayout
  footer={legalFooter}
  title={t(signUpMessages.title)}
  description={state.sentEmail || state.signInNote ? undefined : t(signUpMessages.description)}
  mark={arrival.leaving ? 'waiting' : 'idle'}
>
  {#if state.signInNote}
    <p role="status" class="mb-6 text-center text-sm">{t(state.signInNote)}</p>
    <Button href={state.signInHref} class="w-full">{t(signUpMessages.signIn)}</Button>
  {:else if state.sentEmail}
    <div class="flex flex-col items-center gap-4 text-center">
      <p role="status" class="text-sm">{t(signUpMessages.sent(state.sentEmail))}</p>
      <ResendVerification email={state.sentEmail} />
    </div>
  {:else}
    <!-- No autofocus: no error before the person types. -->
    <ScyllaForm
      {items}
      autofocus={false}
      extraValid={state.termsAnswered}
      onSubmit={state.submit}
      isPending={state.isPending}
    >
      {#snippet footer({ submitted, isPending })}
        <!-- No box when the operator asks no acceptance of the terms. -->
        {#if state.failure}
          <ErrorState size="compact" {...state.failure} />
        {:else if state.terms}
          <TermsCheckbox
            terms={state.terms}
            links={state.links}
            bind:checked={state.acceptedTerms}
            error={termsError(submitted)}
          />
        {/if}
        <SubmitButton class="mt-2 w-full" label={t(signUpMessages.submit)} pending={isPending} />
      {/snippet}
    </ScyllaForm>
    {#if state.links.privacy}
      <p class="mt-4 text-center text-xs text-muted-foreground">
        <LinkedText
          sentence={t(termsMessages.privacyNote(linkSlot('privacy')))}
          links={state.links}
        />
      </p>
    {/if}
    <!-- The first sign-in with a provider makes the account: the terms step then asks the acceptance. -->
    <SignInProviders
      providers={state.providers}
      returnPath={state.returnPath}
      source={state.source}
    />
  {/if}

  {#if !state.signInNote}
    <a
      href={state.loginHref}
      class="mt-6 block text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
    >
      {t(signUpMessages.haveAccount)}
    </a>
  {/if}
</AuthLayout>
