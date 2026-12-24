<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { membershipMessages } from '@base/features/membership/presentation/messages/membership.messages.ts';
</script>

<!-- The access of a member that loads: the roles, then the table of the permissions. -->
<div role="status" aria-busy="true" aria-label={t(membershipMessages.loading)}>
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
    <Skeleton data-part="member-skeleton-roles" class="h-[193px] w-full rounded-xl" />
    <div class="skeleton-frame flex flex-col overflow-hidden rounded-2xl border">
      <div class="flex items-start justify-between gap-4 p-5">
        <div class="flex flex-col gap-1">
          <div class="flex h-7 items-center"><Skeleton class="h-5 w-40" /></div>
          <div class="flex h-4 items-center"><Skeleton class="h-3 w-64" /></div>
        </div>
        <Skeleton class="h-8 w-56 max-w-1/3" />
      </div>
      <div class="flex flex-col gap-0.5 p-1.5">
        <Skeleton data-part="member-skeleton-header" class="h-12 w-full rounded-[10px]" />
        {#each Array.from({ length: 8 }) as _, index (index)}
          <Skeleton data-part="member-skeleton-row" class="h-14 w-full rounded-[10px]" />
        {/each}
      </div>
    </div>
  </div>
</div>
