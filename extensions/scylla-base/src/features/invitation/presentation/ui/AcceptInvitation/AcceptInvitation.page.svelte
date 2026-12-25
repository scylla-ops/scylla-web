<script lang="ts">
  import { onMount } from 'svelte';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import AuthLayout from '@shared/presentation/ui/layout/AuthLayout/AuthLayout.svelte';
  import { LegalFooter } from '@platform/legal';
  import { AcceptInvitationState } from './accept-invitation.state.svelte.ts';
  import { invitationMessages } from '@base/features/invitation/presentation/messages/invitation.messages.ts';

  // Built during initialisation: it reads the token of the link, and its mutation needs an owner.
  const state = new AcceptInvitationState();
  onMount(() => void state.start());
</script>

<!-- The legal links that the operator turned on, at the bottom of the frame. -->
{#snippet legalFooter()}
  <LegalFooter class="pt-6" />
{/snippet}

<AuthLayout footer={legalFooter} title={t(invitationMessages.acceptTitle)}>
  {#if state.step === 'invalid-link'}
    <p role="alert" class="text-center text-sm text-destructive">
      {t(invitationMessages.invalidLink)}
    </p>
    <Button href={state.loginHref} class="mt-6 w-full">{t(invitationMessages.signIn)}</Button>
  {:else if state.step === 'signed-out'}
    <p class="mb-6 text-center text-sm">{t(invitationMessages.signInFirst)}</p>
    <div class="flex flex-col gap-2">
      <Button href={state.signInHref} class="w-full">{t(invitationMessages.signIn)}</Button>
      <Button href={state.signUpHref} variant="outline" class="w-full">
        {t(invitationMessages.createAccount)}
      </Button>
    </div>
  {:else}
    <p role="status" class="text-center text-sm text-muted-foreground">
      {t(invitationMessages.accepting)}
    </p>
  {/if}
</AuthLayout>
