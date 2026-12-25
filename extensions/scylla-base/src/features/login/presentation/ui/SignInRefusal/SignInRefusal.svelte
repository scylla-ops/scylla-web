<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    enter,
    exit,
    fadeIn,
    fold,
    FormItemType,
    MORPH_BOX_CLASS,
    morphHeight,
    ScyllaForm,
    SubmitButton,
    unfold,
    type FormItem,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { checkEmail } from '@shared/utils/account-validation.ts';
  import { loginMessages } from '@base/features/login/presentation/messages/login.messages.ts';
  import { signUpMessages } from '@base/features/login/presentation/messages/sign-up.messages.ts';
  import { verificationMessages } from '@base/features/login/presentation/messages/verification.messages.ts';
  import type { SignInRefusal } from '../login.state.svelte.ts';
  import { SignInRefusalState } from './sign-in-refusal.state.svelte.ts';

  let { refusal }: { refusal: SignInRefusal } = $props();

  // Built during initialisation: its query and its mutation need an owner.
  const state = new SignInRefusalState(() => refusal);
  const answer = $derived(state.answer);

  const items: readonly FormItem<'email'>[] = $derived([
    {
      id: 'email',
      label: t(signUpMessages.email),
      placeholder: t(signUpMessages.emailPlaceholder),
      type: FormItemType.Input,
      inputType: 'email',
      autocomplete: 'email',
      validate: checkEmail,
    },
  ]);
</script>

<!-- Under a refused sign-in: what to do next. It says the same for each account. -->
<div class="flex flex-col gap-3 pt-4 pb-2 text-center" in:unfold out:fold>
  <!-- The alert stays: a screen reader then reads the new copy of the texts at each refusal. -->
  <div role="alert" class="text-sm">
    {#key refusal.count}
      <div class="flex flex-col gap-1" in:fadeIn>
        <p class="text-destructive">{t(loginMessages.refused)}</p>
        <p class="text-balance text-muted-foreground">{t(loginMessages.newAccount)}</p>
      </div>
    {/key}
  </div>
  <!-- One item of the column: the box of the result is empty at rest, and must add no gap. -->
  <div>
    <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#if state.asksEmail}
        <!--
          Its label is on the left, as in the other forms. The field is off while the call runs, so
          the button takes the focus; then the form gives it back to a field that is not valid.
        -->
        <div
          class="text-left"
          in:enter
          out:exit
          onsubmitcapture={event => event.submitter?.focus({ preventScroll: true })}
        >
          <ScyllaForm
            {items}
            class="gap-4"
            autofocus="email"
            onSubmit={values => state.sendTyped(values.email)}
            isPending={state.isPending}
          >
            {#snippet footer({ isPending })}
              <SubmitButton
                variant="outline"
                class="mt-2 w-full"
                label={t(verificationMessages.sendNew)}
                pending={isPending}
              />
            {/snippet}
          </ScyllaForm>
        </div>
      {:else}
        <div in:enter out:exit>
          <!-- The email field takes the focus in the click: a phone opens its keyboard only then. -->
          <SubmitButton
            variant="outline"
            class="w-full"
            label={t(verificationMessages.sendNew)}
            pending={state.isPending}
            onclick={() => flushSync(state.requestLink)}
          />
        </div>
      {/if}
    </div>
    <div role="status" class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#key answer?.count}
        <div in:enter out:exit>
          {#if answer?.outcome === 'sent'}
            <div class="flex flex-col gap-1 pt-3 text-balance wrap-anywhere">
              <p class="text-sm">{t(verificationMessages.sent(answer.email))}</p>
              <p class="text-xs text-muted-foreground">
                {state.sender
                  ? t(verificationMessages.sender(state.sender))
                  : t(verificationMessages.spam)}
              </p>
            </div>
          {:else if answer}
            <p class="pt-3 text-sm text-destructive">{t(verificationMessages.limited)}</p>
          {/if}
        </div>
      {/key}
    </div>
  </div>
</div>
