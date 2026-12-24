<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import XIcon from '@lucide/svelte/icons/x';
  import { MediaQuery } from 'svelte/reactivity';
  import { Button } from '../../primitives/index.ts';
  import type { LucideIcon } from '../../icon.ts';
  import { toast } from '../../utils/toast.ts';
  import { activeLocale, t } from '../../i18n/lingui.adapter.svelte.ts';
  // Not the group barrels: they would import this file back.
  import GatedButton from '../../controls/GatedButton/GatedButton.svelte';
  import ConfirmOperationAlertDialog from '../../feedback/ConfirmOperationAlertDialog/ConfirmOperationAlertDialog.svelte';
  import PageAction from '../PageHeader/PageAction.svelte';
  import PageHeader from '../PageHeader/PageHeader.svelte';
  import { createCountRoll } from '../../motion/count-roll.ts';
  import { enter, exit } from '../../motion/enter.ts';
  import type { BulkDeleteResult } from '../../state/feature-selection.state.svelte.ts';
  import { createDialogTarget } from '../../state/dialog-target.state.svelte.ts';
  import { featureHeaderMessages } from './feature-header.messages.ts';
  import { countedLabel, countedNoun } from './feature-header.ts';

  interface Props {
    count?: number;
    label: string;
    /** The icon of an entity before the title, 48 px. */
    leading?: Snippet;
    underLabel?: Snippet;
    pluralLabel?: string;
    selectedCount?: number;
    /** Disables "Select all": it keeps its place, so the actions around it do not move. */
    allSelected?: boolean;
    onSelectAll?: () => void;
    /** Turns off "Select all" in its place, e.g. in a mode that selects nothing. */
    selectDisabled?: boolean;
    onClearSelection?: () => void;
    /** Its result gives the counts of the message. With no result, each selected item is deleted. */
    onDeleteSelection?: () => Promise<BulkDeleteResult | void> | void;
    /** A bulk delete of these rows runs already, e.g. one that started before the page changed. */
    deleting?: boolean;
    onNew?: () => void;
    newLabel?: string;
    /** Before the label of "New". On a phone it stands alone, a plus by default. */
    newIcon?: LucideIcon;
    /** False disables "New" and shows `newDeniedReason`. */
    canNew?: boolean;
    newDeniedReason?: string;
    /** False disables the bulk delete and shows `deleteDeniedReason`. */
    canDelete?: boolean;
    deleteDeniedReason?: string;
    extraActions?: Snippet;
    /** An icon button before "New", which stays on the line of the title on a phone. */
    pinnedActions?: Snippet;
  }

  let {
    count,
    label,
    leading,
    underLabel,
    pluralLabel,
    selectedCount = 0,
    allSelected = false,
    onSelectAll,
    selectDisabled = false,
    onClearSelection,
    onDeleteSelection,
    deleting = false,
    onNew,
    newLabel,
    newIcon,
    canNew = true,
    newDeniedReason,
    canDelete = true,
    deleteDeniedReason,
    extraActions,
    pinnedActions,
  }: Props = $props();

  /** The message stays short: the counts say how many items the others are. */
  const MAX_REASONS = 2;

  /** The count of the confirmation: it stays in the title while the dialog closes. */
  const asking = createDialogTarget<number>();

  // The list can lose a selected row under the open dialog: the title says what the action deletes
  // now. With nothing left, the dialog closes, else the next selected row would open it again.
  $effect(() => {
    if (asking.current === null) return;
    if (selectedCount > 0) asking.open(selectedCount);
    else asking.close();
  });

  const { rollIn, rollOut } = createCountRoll(() => count ?? 0);

  // A phone: the selection actions are a bar at the bottom of the screen.
  const phone = new MediaQuery('(max-width: 639px)');
  const showSelectionBar = $derived(
    phone.current && selectedCount > 0 && (!!onClearSelection || !!onDeleteSelection),
  );

  /** With no count yet (the list still loads), the title names the whole list: the plural. */
  const displayLabel = $derived(
    count === undefined
      ? (pluralLabel ?? label)
      : countedLabel(count, label, pluralLabel ?? label, activeLocale()),
  );
  const deleteTitle = $derived.by(() => {
    const shown = asking.shown ?? selectedCount;
    return t(
      featureHeaderMessages.deleteTitle(
        shown,
        countedNoun(shown, label, pluralLabel ?? label, activeLocale()),
      ),
    );
  });
  const newButtonLabel = $derived(newLabel ?? t(featureHeaderMessages.newEntity(label)));

  /** A bulk delete runs: its rows stay selected until it ends, so a second one would take them. */
  let started = $state(false);
  const running = $derived(started || deleting);

  /**
   * An action of the selection turns itself off or goes away: the focus goes to the first of
   * `parts` that is there, and not to the page. Not when the person is elsewhere by now.
   */
  const focusNext = async (...parts: ('clear' | 'select-all' | 'new')[]) => {
    const from = document.activeElement;
    await tick();
    const now = document.activeElement;
    if (now !== from && now !== null && now !== document.body) return;
    for (const part of parts) {
      const button = document.querySelector<HTMLButtonElement>(
        `[data-part="feature-header-${part}"]:not(:disabled)`,
      );
      if (button) return button.focus({ preventScroll: true });
    }
  };

  const selectAll = () => {
    onSelectAll?.();
    void focusNext('clear');
  };

  const clearSelection = () => {
    onClearSelection?.();
    void focusNext('select-all');
  };

  const handleDelete = async () => {
    // The delete clears the selection, so `selectedCount` reads 0 once it resolves.
    const asked = selectedCount;
    const all = allSelected;
    started = true;
    asking.close();
    try {
      const { deletedCount, failedCount, reasons = [] } = (await onDeleteSelection?.()) ?? {
        deletedCount: asked,
        failedCount: 0,
      };
      if (failedCount === 0) {
        toast.success(t(featureHeaderMessages.itemsDeleted(deletedCount)));
        return;
      }
      const counts = t(featureHeaderMessages.itemsPartlyDeleted(deletedCount, failedCount));
      if (reasons.length === 0) toast.warning(counts);
      else toast.warning(counts, { description: reasons.slice(0, MAX_REASONS).join(' ') });
    } catch {
      // The error toast comes from the global mutation handler.
    } finally {
      started = false;
      const active = document.activeElement;
      const onDelete = active === document.querySelector('[data-part="feature-header-delete"]');
      if (selectedCount === 0 && (onDelete || active === document.body)) {
        // With each item gone, "Select all" goes away too.
        void (all ? focusNext('new') : focusNext('select-all', 'new'));
      }
    }
  };
</script>

<!-- On the bar of a phone under 400 px, an icon with its name for a screen reader. -->
{#snippet barLabel(Icon: LucideIcon, label: string, onBar: boolean)}
  {#if onBar}
    <Icon class="size-4 min-[400px]:hidden" />
    <span class="max-[399px]:sr-only">{label}</span>
  {:else}
    {label}
  {/if}
{/snippet}

{#snippet selectionActions(variant: 'outline' | 'ghost')}
  {@const onBar = variant === 'ghost'}
  {@const barButton = 'h-11 max-[399px]:w-11 max-[399px]:px-0 text-background hover:bg-background/10 hover:text-background'}
  <!--
    The actions of a selection come first: the row is aligned to the right, thus they appear on
    its left and push nothing. "Select all" stays in its place, disabled when all are selected.
  -->
  {#if selectedCount > 0 && onClearSelection}
    <span class="flex" in:enter out:exit>
      <Button {variant} class={onBar ? barButton : undefined} onclick={clearSelection} data-part="feature-header-clear">
        {@render barLabel(XIcon, t(featureHeaderMessages.clear), onBar)}
      </Button>
    </span>
  {/if}

  {#if selectedCount > 0 && onDeleteSelection}
    <span class="flex" in:enter out:exit>
      <GatedButton
        allowed={canDelete && !running}
        deniedReason={running ? t(featureHeaderMessages.deleteRunning) : deleteDeniedReason}
        tooltip={t(featureHeaderMessages.delete)}
        size="icon"
        variant="destructive"
        onclick={() => asking.open(selectedCount)}
        class={onBar ? 'size-11' : undefined}
        data-part="feature-header-delete"
      >
        <TrashIcon class="size-4" />
        <span class="sr-only">{t(featureHeaderMessages.delete)}</span>
      </GatedButton>
    </span>
  {/if}

  {#if onSelectAll && !!count}
    <span class="flex" in:enter out:exit>
      <Button
        {variant}
        class={onBar ? barButton : undefined}
        disabled={allSelected || selectDisabled}
        onclick={selectAll}
        data-part="feature-header-select-all"
      >
        {@render barLabel(ListChecksIcon, t(featureHeaderMessages.selectAll), onBar)}
      </Button>
    </span>
  {/if}
{/snippet}

{#snippet title()}
  {#if count !== undefined}
    <span class="mr-2 inline-grid text-primary">
      {#key count}
        <span class="col-start-1 row-start-1" in:rollIn out:rollOut>{count}</span>
      {/key}
    </span>
  {/if}
  <span class="text-foreground">{displayLabel}</span>
{/snippet}

{#snippet secondary()}
  {#if !phone.current}
    {@render selectionActions('outline')}
  {/if}
  {@render extraActions?.()}
{/snippet}

{#snippet pinned()}
  {@render pinnedActions?.()}
  {#if onNew}
    <PageAction
      label={newButtonLabel}
      icon={newIcon}
      allowed={canNew}
      deniedReason={newDeniedReason}
      onclick={onNew}
      data-part="feature-header-new"
    />
  {/if}
{/snippet}

<PageHeader {title} {leading} meta={underLabel} {secondary} {pinned} />

<!-- Not in the header: it is a container, which would hold a `fixed` bar. -->
{#if showSelectionBar}
  <div
    in:enter
    out:exit
    data-part="feature-header-selection-bar"
    class="fixed inset-x-3 bottom-[calc(1rem+var(--shell-bottom-inset,0px)+var(--page-footer,0px))] z-40 flex items-center gap-1 rounded-2xl bg-foreground py-1.5 pr-1.5 pl-4 text-background shadow-[0_12px_32px_-8px_oklch(0_0_0/0.35)]"
  >
    <span class="min-w-0 flex-1 truncate text-sm font-semibold">
      {t(featureHeaderMessages.selected(selectedCount))}
    </span>
    {@render selectionActions('ghost')}
  </div>
{/if}

{#if onDeleteSelection}
  <ConfirmOperationAlertDialog
    open={asking.current !== null}
    onOpenChange={next => !next && asking.close()}
    onContinue={handleDelete}
    title={deleteTitle}
    continueLabel={t(featureHeaderMessages.delete)}
  />
{/if}
