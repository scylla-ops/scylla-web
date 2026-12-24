<script lang="ts">
  import { loadOnboardingTour } from '@base/features/onboarding';
  import {
    skipReleaseOfNewAccount,
    unseenRelease,
  } from '@base/shell/presentation/layout/whats-new.state.svelte.ts';
  import { userState } from '@platform/user-state';
  import WhatsNewDialog from '../WhatsNewDialog/WhatsNewDialog.svelte';

  const ready = userState.whenLoaded().then(skipReleaseOfNewAccount);
</script>

<!--
  One window at a time: the release announcement first, then the onboarding tour. Both wait for the
  state of the person: a new device must not show the dialog that this person already closed. A new
  account starts with the welcome of the tour.
-->
{#await ready then}
  {#if unseenRelease()}
    <WhatsNewDialog />
  {:else}
    {#await loadOnboardingTour() then { default: OnboardingTour }}
      <OnboardingTour />
    {/await}
  {/if}
{/await}
