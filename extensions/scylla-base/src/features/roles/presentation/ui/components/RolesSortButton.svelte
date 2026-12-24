<script lang="ts">
  import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
  import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
  import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
  import { t } from '@scylla/ui/i18n';
  import { Button } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { rolesMessages, sortStates } from '../../messages/roles.messages.ts';
  import { nextSort, type RoleSort } from '../../presenters/roles-list.presenter.ts';

  interface Props {
    sort: RoleSort;
    onSortChange: (next: RoleSort) => void;
    /** Over the cards of a narrow box, which have no header row: the button says what it does. */
    standalone?: boolean;
  }

  let { sort, onSortChange, standalone = false }: Props = $props();

  const ICONS = { none: ArrowUpDownIcon, asc: ArrowUpIcon, desc: ArrowDownIcon };
  const Icon = $derived(ICONS[sort]);
  const change = () => onSortChange(nextSort(sort));
</script>

{#snippet icon()}
  <Icon class={cn('size-3.5', sort === 'none' && 'text-muted-foreground/60')} />
{/snippet}

{#if standalone}
  <Button variant="outline" size="sm" class="shrink-0" onclick={change}>
    {t(rolesMessages.sortByName)}
    <!-- The header cell of the table has `aria-sort`; here, the name of the button tells the order. -->
    <span class="sr-only">{t(sortStates[sort])}</span>
    {@render icon()}
  </Button>
{:else}
  <button type="button" class="inline-flex items-center gap-1 text-foreground" onclick={change}>
    {t(rolesMessages.role)}
    {@render icon()}
  </button>
{/if}
