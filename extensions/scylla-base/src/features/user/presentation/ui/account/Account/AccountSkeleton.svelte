<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import type { AccountSectionId } from './account-sections.registry.ts';

  interface Props {
    section: AccountSectionId;
  }

  let { section }: Props = $props();
</script>

<!--
  The cards of the account that load, in the column of the cards. The texts of the real cards
  wrap in a narrow column: the heights follow the width of the column (measured values). The
  card "Profile" gets a line of text below 336 px. The card "Profile photo" gets a line of text below 640 px and 345 px, and its colors wrap below
  322 px.
-->
<div
  class="@container flex min-w-0 flex-1 flex-col gap-6"
  role="status"
  aria-busy="true"
  aria-label={t(userMessages.loading)}
>
  {#if section === 'profile'}
    <Skeleton
      data-part="account-skeleton-card"
      class="h-[505px] w-full rounded-xl @min-[336px]:h-[489px]"
    />
    <Skeleton
      data-part="account-skeleton-card"
      class="h-[436px] w-full rounded-xl @min-[322px]:h-[396px] @min-[345px]:h-[376px] @min-[640px]:h-[356px]"
    />
  {:else}
    <Skeleton data-part="account-skeleton-card" class="h-64 w-full rounded-xl" />
  {/if}
</div>
