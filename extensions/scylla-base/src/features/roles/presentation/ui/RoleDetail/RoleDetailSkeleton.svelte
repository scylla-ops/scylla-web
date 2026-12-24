<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { rolesMessages } from '../../messages/roles.messages.ts';
</script>

<!-- The role that loads: the table of the permissions, then the card "About this role". -->
<div role="status" aria-busy="true" aria-label={t(rolesMessages.loading)}>
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div class="skeleton-frame flex flex-col overflow-hidden rounded-2xl border">
      <div class="flex flex-col gap-1 p-5">
        <div class="flex h-7 items-center"><Skeleton class="h-5 w-40" /></div>
        <div class="flex h-4 items-center"><Skeleton class="h-3 w-64" /></div>
      </div>
      <div class="flex flex-col gap-0.5 p-1.5">
        <Skeleton data-part="role-skeleton-header" class="h-12 w-full rounded-[10px]" />
        {#each Array.from({ length: 8 }) as _, index (index)}
          <Skeleton data-part="role-skeleton-row" class="h-14 w-full rounded-[10px]" />
        {/each}
      </div>
    </div>
    <Skeleton data-part="role-skeleton-about" class="h-[350px] w-full rounded-2xl" />
  </div>
</div>
