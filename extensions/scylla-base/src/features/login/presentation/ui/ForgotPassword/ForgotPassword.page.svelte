<script lang="ts">
  import { FormItemType, ScyllaForm, SubmitButton, type FormItem } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { checkEmail } from '@shared/utils/account-validation.ts';
  import type {
    PasswordResetDelivery,
  } from '@base/features/login/domain/structs/password-reset-delivery.struct.ts';
  import {
    ForgotPasswordState,
  } from './forgot-password.state.svelte.ts';
  import AuthLayout from '@shared/presentation/ui/layout/AuthLayout/AuthLayout.svelte';
  import { LegalFooter } from '@platform/legal';
  import {
    signUpSourceOf,
    withSignUpSource,
  } from '@base/features/login/presentation/mappers/sign-up-source.mapper.ts';
  import { passwordResetMessages } from '@base/features/login/presentation/messages/password-reset.messages.ts';

  // Built during initialisation: its mutation needs an owner.
  const state = new ForgotPasswordState();
  const signInHref = withSignUpSource('/login', signUpSourceOf(window.location.search));

  const SENT = {
    mail: passwordResetMessages.sentByMail,
    'server-log': passwordResetMessages.sentToServerLog,
    unknown: passwordResetMessages.sentUnknown,
  } satisfies Record<PasswordResetDelivery, unknown>;

  const items: readonly FormItem<'email'>[] = $derived([
    {
      id: 'email',
      label: t(passwordResetMessages.email),
      placeholder: t(passwordResetMessages.emailPlaceholder),
      type: FormItemType.Input,
      inputType: 'email',
      autocomplete: 'email',
      validate: checkEmail,
    },
  ]);
</script>

<!-- The legal links that the operator turned on, at the bottom of the frame. -->
{#snippet legalFooter()}
  <LegalFooter class="pt-6" />
{/snippet}

<AuthLayout
  footer={legalFooter}
  title={t(passwordResetMessages.forgotTitle)}
  description={state.delivery ? undefined : t(passwordResetMessages.forgotDescription)}
>
  {#if state.delivery}
    <p role="status" class="text-center text-sm">{t(SENT[state.delivery])}</p>
  {:else}
    <!-- No autofocus: no error before the person types. -->
    <ScyllaForm
      {items}
      autofocus={false}
      onSubmit={values => state.submit(values.email)}
      isPending={state.isPending}
    >
      {#snippet footer({ isPending })}
        <SubmitButton
          class="mt-2 w-full"
          label={t(passwordResetMessages.sendLink)}
          pending={isPending}
        />
      {/snippet}
    </ScyllaForm>
  {/if}

  <a
    href={signInHref}
    class="mt-6 block text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
  >
    {t(passwordResetMessages.backToSignIn)}
  </a>
</AuthLayout>
