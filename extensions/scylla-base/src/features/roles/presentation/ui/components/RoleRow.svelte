<script lang="ts">
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import LockIcon from '@lucide/svelte/icons/lock';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import { TruncatedText } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { TableCell, TableRow } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import type { CatalogArea } from '../../../domain/structs/catalog.struct.ts';
  import { levelLabels, rolesMessages } from '../../messages/roles.messages.ts';
  import { roleDescription, roleName } from '../../role-labels.ts';
  import HolderStack from './HolderStack/HolderStack.svelte';
  import LevelTile from './LevelTile.svelte';
  import RolePermissions from './RolePermissions/RolePermissions.svelte';
  import { ROLE_CARD_CLASS } from './roles-table.ts';

  interface Props {
    role: RoleEntity;
    /** Unset when the catalog did not load: the row shows no summary of the permissions. */
    areas?: readonly CatalogArea[];
    workspaceId?: string;
    canSeeHolders: boolean;
    /** A card in a narrow box: the table does not fit there. */
    asCard?: boolean;
    onOpen: (key: string) => void;
  }

  let { role, areas, workspaceId, canSeeHolders, asCard = false, onOpen }: Props = $props();

  /** Over the click area of the card: a control and a cut text take the pointer, the rest does not. */
  const OVER_CARD =
    'pointer-events-none z-10 [&_:is(button,a,[data-hint])]:pointer-events-auto';

  const name = $derived(roleName(role));
  const level = $derived(t(levelLabels[role.level]));
  const description = $derived(roleDescription(role));
</script>

{#snippet levelLine()}
  <span class="font-medium text-foreground">{level}</span>
  {#if description}
    · {description}
  {/if}
{/snippet}

{#snippet identity()}
  <div class="flex items-center gap-3.5">
    <LevelTile level={role.level} />
    <div class="flex min-w-0 flex-col">
      <div class={cn('flex min-w-0 items-center gap-x-2', asCard && 'flex-wrap')}>
        <button
          type="button"
          class={cn(
            'min-w-0 text-left font-medium text-foreground hover:underline',
            // The whole card opens the role, as the row does; its other controls are over it.
            asCard ? 'wrap-anywhere after:absolute after:inset-0 after:rounded-xl' : 'truncate',
          )}
          data-hint={name}
          onclick={event => {
            event.stopPropagation();
            onOpen(role.key);
          }}
        >
          {name}
        </button>
        {#if role.builtin}
          <span class="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <LockIcon class="size-3" />
            {t(rolesMessages.builtIn)}
          </span>
        {:else}
          <span
            class="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/14 py-0.5 pr-2 pl-1.5 text-xs font-medium text-foreground"
          >
            <PencilIcon class="size-[11px]" />
            {t(rolesMessages.custom)}
          </span>
        {/if}
      </div>
      {#if asCard}
        <!-- Whole in a card: a phone shows no hint. -->
        <p class="text-xs wrap-anywhere text-muted-foreground">{@render levelLine()}</p>
      {:else}
        <TruncatedText
          class="text-xs text-muted-foreground"
          tooltip={description ? `${level} · ${description}` : level}
        >
          {@render levelLine()}
        </TruncatedText>
      {/if}
    </div>
  </div>
{/snippet}

{#if asCard}
  <article class={ROLE_CARD_CLASS}>
    {@render identity()}
    <!-- The full width: the chips count how many of them fit in it. -->
    <div class={OVER_CARD}><RolePermissions {role} {areas} /></div>
    <div class={cn(OVER_CARD, 'flex min-h-6 w-fit max-w-full items-center')}>
      <HolderStack {role} {workspaceId} {canSeeHolders} />
    </div>
  </article>
{:else}
  <TableRow class="h-14" onclick={() => onOpen(role.key)}>
    <TableCell>
      {@render identity()}
    </TableCell>
    <TableCell class="pl-0"><RolePermissions {role} {areas} /></TableCell>
    <TableCell class="pl-0">
      <HolderStack {role} {workspaceId} {canSeeHolders} />
    </TableCell>
    <TableCell class="pl-0 text-muted-foreground">
      <ChevronRightIcon class="size-4" />
    </TableCell>
  </TableRow>
{/if}
