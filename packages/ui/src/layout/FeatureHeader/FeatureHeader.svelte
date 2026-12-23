<script lang="ts">
  import type { Snippet } from 'svelte';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import { MediaQuery } from 'svelte/reactivity';
  import { Button } from '../../primitives/index.ts';
  import type { LucideIcon } from '../../icon.ts';
  import { toast } from '../../utils/toast.ts';
  import { activeLocale, t } from '../../i18n/lingui.adapter.svelte.ts';
  // Not the group barrels: they would import this file back.
  import GatedButton from '../../controls/GatedButton/GatedButton.svelte';
  import ConfirmOperationAlertDialog from '../../feedback/ConfirmOperationAlertDialog/ConfirmOperationAlertDialog.svelte';
  import { createCountRoll } from '../../motion/count-roll.ts';
  import { enter, exit } from '../../motion/enter.ts';
  import type { BulkDeleteResult } from '../../state/feature-selection.state.svelte.ts';
  import { createDialogTarget } from '../../state/dialog-target.state.svelte.ts';
  import { featureHeaderMessages } from './feature-header.messages.ts';
  import { countedLabel, countedNoun } from './feature-header.ts';

  interface Props {
    count?: number;
    label: string;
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
  }

  let {
    count,
    label,
    underLabel,
    pluralLabel,
    selectedCount = 0,
    allSelected = false,
    onSelectAll,
    selectDisabled = false,
    onClearSelection,
    onDeleteSelection,
    onNew,
    newLabel,
    newIcon: NewIcon,
    canNew = true,
    newDeniedReason,
    canDelete = true,
    deleteDeniedReason,
    extraActions,
  }: Props = $props();

  /** The count of the confirmation: it stays in the title while the dialog closes. */
  const deleting = createDialogTarget<number>();

  // The list can lose a selected row under the open dialog: the title says what the action deletes
  // now. With nothing left, the dialog closes, else the next selected row would open it again.
  $effect(() => {
    if (deleting.current === null) return;
    if (selectedCount > 0) deleting.open(selectedCount);
    else deleting.close();
  });

  const { rollIn, rollOut } = createCountRoll(() => count ?? 0);

  // A phone: "New" becomes an icon, the selection actions a bar at the bottom of the screen.
  const phone = new MediaQuery('(max-width: 639px)');
  const PhoneNewIcon = $derived(NewIcon ?? PlusIcon);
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
    const shown = deleting.shown ?? selectedCount;
    return t(
      featureHeaderMessages.deleteTitle(
        shown,
        countedNoun(shown, label, pluralLabel ?? label, activeLocale()),
      ),
    );
  });
  const newButtonLabel = $derived(newLabel ?? t(featureHeaderMessages.newEntity(label)));

  /** A bulk delete runs: its rows stay selected until it ends, so a second one would take them. */
  let running = $state(false);

  // The dialog that closes takes no click, so the second click of a double click on "Delete" lands
  // on the page: it would select the row, or open the card, that is under the button.
  let confirmed = false;
  const stopSecondClick = (event: MouseEvent) => {
    if (!confirmed) return;
    if (event.detail > 1) {
      event.preventDefault();
      event.stopPropagation();
    } else {
      confirmed = false;
    }
  };

  const handleDelete = async () => {
    // The delete clears the selection, so `selectedCount` reads 0 once it resolves.
    const asked = selectedCount;
    confirmed = true;
    running = true;
    deleting.close();
    try {
      const { deletedCount, failedCount } = (await onDeleteSelection?.()) ?? {
        deletedCount: asked,
        failedCount: 0,
      };
      if (failedCount === 0) toast.success(t(featureHeaderMessages.itemsDeleted(deletedCount)));
      else toast.warning(t(featureHeaderMessages.itemsPartlyDeleted(deletedCount, failedCount)));
    } catch {
      // The error toast comes from the global mutation handler.
    } finally {
      running = false;
    }
  };
</script>

<svelte:window onclickcapture={stopSecondClick} />

{#snippet selectionActions(variant: 'outline' | 'ghost')}
  {@const onBar = variant === 'ghost'}
  {@const barButton = 'h-11 text-background hover:bg-background/10 hover:text-background'}
  <!--
    The actions of a selection come first: the row is aligned to the right, thus they appear on
    its left and push nothing. "Select all" stays in its place, disabled when all are selected.
  -->
  {#if selectedCount > 0 && onClearSelection}
    <span class="flex" in:enter out:exit>
      <Button {variant} class={onBar ? barButton : undefined} onclick={onClearSelection}>
        {t(featureHeaderMessages.clear)}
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
        onclick={() => deleting.open(selectedCount)}
        class={onBar ? 'size-11' : 'h-9 w-9 cursor-pointer transition-all'}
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
        onclick={onSelectAll}
      >
        {t(featureHeaderMessages.selectAll)}
      </Button>
    </span>
  {/if}
{/snippet}

<div class="flex w-full flex-row flex-wrap items-center justify-between gap-x-4 gap-y-3">
  <div class="flex min-w-0 flex-col gap-0.75">
    <div class="flex flex-row flex-wrap gap-4">
      <h1 class="min-w-0 break-words">
        {#if count !== undefined}
          <span class="mr-2 inline-grid text-primary">
            {#key count}
              <span class="col-start-1 row-start-1" in:rollIn out:rollOut>{count}</span>
            {/key}
          </span>
        {/if}
        <span class="text-foreground">{displayLabel}</span>
      </h1>
    </div>
    {#if underLabel}{@render underLabel()}{/if}
  </div>

  <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
    {#if !phone.current}
      {@render selectionActions('outline')}
    {/if}

    {#if extraActions}{@render extraActions()}{/if}

    {#if onNew}
      <GatedButton
        allowed={canNew}
        deniedReason={newDeniedReason}
        onclick={onNew}
        size={phone.current ? 'icon' : 'default'}
        class={phone.current ? 'size-11' : undefined}
        data-part="feature-header-new"
      >
        {#if phone.current}
          <PhoneNewIcon class="size-5" />
          <span class="sr-only">{newButtonLabel}</span>
        {:else}
          {#if NewIcon}<NewIcon />{/if}
          {newButtonLabel}
        {/if}
      </GatedButton>
    {/if}
  </div>

  {#if showSelectionBar}
    <div
      in:enter
      out:exit
      data-part="feature-header-selection-bar"
      class="fixed inset-x-3 bottom-[calc(1rem+var(--shell-bottom-inset,0px))] z-40 flex items-center gap-1 rounded-2xl bg-foreground py-1.5 pr-1.5 pl-4 text-background shadow-[0_12px_32px_-8px_oklch(0_0_0/0.35)]"
    >
      <span class="flex-1 text-sm font-semibold">
        {t(featureHeaderMessages.selected(selectedCount))}
      </span>
      {@render selectionActions('ghost')}
    </div>
  {/if}

  {#if onDeleteSelection}
    <ConfirmOperationAlertDialog
      open={deleting.current !== null}
      onOpenChange={next => !next && deleting.close()}
      onContinue={handleDelete}
      title={deleteTitle}
      continueLabel={t(featureHeaderMessages.delete)}
    />
  {/if}
</div>
