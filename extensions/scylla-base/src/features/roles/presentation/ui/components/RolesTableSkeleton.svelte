<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { rolesMessages } from '../../messages/roles.messages.ts';
  import { ROLE_GROUP_ROW_PX, ROLE_HEADER_ROW_PX, ROLE_SKELETON_ROW_PX } from './roles-table.ts';

  interface Props {
    rows?: number;
  }

  let { rows = 5 }: Props = $props();
</script>

<!--
  The roles of the instance that load, in the frame of their table, at each width: the header,
  the label of the first group, then the roles. The table scrolls in a narrow frame, so its
  skeleton is never a list of cards. The frame waits as the bars do (`.skeleton-frame`).
-->
<div
  data-part="roles-skeleton"
  class="skeleton-frame relative w-full rounded-2xl border border-border bg-card p-1.5"
  role="status"
  aria-busy="true"
  aria-label={t(rolesMessages.loading)}
>
  <div class="flex flex-col gap-0.5">
    <Skeleton
      data-part="roles-skeleton-header"
      class="w-full rounded-[10px]"
      style="height: {ROLE_HEADER_ROW_PX}px"
    />
    <div
      data-part="roles-skeleton-group"
      class="flex items-center gap-2 px-2"
      style="height: {ROLE_GROUP_ROW_PX}px"
    >
      <Skeleton class="h-3 w-24" />
      <Skeleton class="h-3 w-48 max-sm:hidden" />
    </div>
    {#each Array.from({ length: rows }) as _, index (index)}
      <div
        data-part="roles-skeleton-row"
        class="flex items-center gap-4 rounded-[10px] px-2"
        style="height: {ROLE_SKELETON_ROW_PX}px"
      >
        <div class="flex w-[38%] min-w-0 flex-col gap-2">
          <Skeleton class="h-4 w-32 max-w-full" />
          <Skeleton class="h-3 w-48 max-w-full" />
        </div>
        <Skeleton class="h-4 w-24 max-sm:hidden" />
        <Skeleton class="ml-auto h-6 w-16 rounded-full" />
      </div>
    {/each}
  </div>
</div>
