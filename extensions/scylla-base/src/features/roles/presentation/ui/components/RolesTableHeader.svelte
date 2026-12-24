<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { TableHead, TableHeader } from '@scylla/ui/primitives';
  import { rolesMessages } from '../../messages/roles.messages.ts';
  import type { RoleSort } from '../../presenters/roles-list.presenter.ts';
  import RolesSortButton from './RolesSortButton.svelte';

  let { sort, onSortChange }: { sort: RoleSort; onSortChange: (next: RoleSort) => void } = $props();

  const ARIA_SORT = { none: 'none', asc: 'ascending', desc: 'descending' } as const;
</script>

<!-- A plain row, not `TableRow`: the table fades in as one part, with its frame. -->
<TableHeader>
  <tr data-slot="table-row">
    <TableHead class="w-[37%]" aria-sort={ARIA_SORT[sort]}>
      <RolesSortButton {sort} {onSortChange} />
    </TableHead>
    <TableHead class="pl-0">{t(rolesMessages.permissions)}</TableHead>
    <TableHead class="w-[216px] pl-0">{t(rolesMessages.holders)}</TableHead>
    <TableHead class="w-8 pl-0">
      <span class="sr-only">{t(rolesMessages.columnActions)}</span>
    </TableHead>
  </tr>
</TableHeader>
