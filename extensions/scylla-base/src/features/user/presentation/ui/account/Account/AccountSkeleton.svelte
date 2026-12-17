<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import type { AccountSectionId } from './account-sections.registry.ts';
  import AccountNav from './AccountNav.svelte';

  interface Props {
    section: AccountSectionId;
    /** In a workspace, the second sidebar of the shell has the links: no nav here. */
    inWorkspace: boolean;
  }

  let { section, inWorkspace }: Props = $props();
</script>

<!-- The account that loads: the header, the links (they read no data), then the cards. -->
<div class={cn('mx-auto flex w-full max-w-5xl flex-col gap-6', inWorkspace ? 'pb-20' : 'pb-8')}>
  <div class="skeleton-frame flex items-center gap-4 border-b pb-6">
    <Skeleton class="size-12 shrink-0 rounded-full" />
    <div class="flex min-w-0 flex-col gap-1">
      <div class="flex h-10 items-center"><Skeleton class="h-7 w-56" /></div>
      <div class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></div>
    </div>
  </div>

  <div class="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
    {#if !inWorkspace}
      <AccountNav current={section} />
    {/if}
    <div
      class="flex min-w-0 flex-1 flex-col gap-6"
      role="status"
      aria-busy="true"
      aria-label={t(userMessages.loading)}
    >
      {#if section === 'profile'}
        <Skeleton class="h-[445px] w-full rounded-xl" />
        <Skeleton class="h-[356px] w-full rounded-xl" />
      {:else}
        <Skeleton class="h-64 w-full rounded-xl" />
      {/if}
    </div>
  </div>
</div>
