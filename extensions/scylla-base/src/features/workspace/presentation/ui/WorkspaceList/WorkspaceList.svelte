<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { flip } from 'svelte/animate';
  import CheckIcon from '@lucide/svelte/icons/check';
  import LayoutListIcon from '@lucide/svelte/icons/layout-list';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import UsersIcon from '@lucide/svelte/icons/users';
  import { can, Permission } from '@platform/authz';
  import { imageUrl } from '@platform/grpc';
  import { navigateTo, contextStore, workspaceUrl } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import { Skeleton } from '@scylla/ui/primitives';
  import {
    IconButton,
    SearchField,
    fold,
    motionDuration,
    unfold,
  } from '@scylla/ui';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { cn, matchesSearch } from '@scylla/ui/utils';
  import { IdentityAvatar, WorkspaceIcon } from '@shared/presentation/ui';
  import type { WorkspaceEntity } from '@base/features/workspace/domain/entities/workspace.entity.ts';
  import { workspaceQueries } from '@base/features/workspace/presentation/workspace.queries.ts';
  import { workspaceMessages } from '@base/features/workspace/presentation/messages/workspace.messages.ts';
  import {
    OTHERS_LIMIT,
    SEARCH_DELAY_MS,
    allWorkspacesHref,
    ownerHint,
    ownerName,
    workspaceSearchFields,
  } from '@base/features/workspace/presentation/presenters/workspace-owner.presenter.ts';
  import WorkspaceRow from './WorkspaceRow.svelte';
  import { createWorkspacePermissions } from './workspace-permissions.state.svelte.ts';

  type RowProps = {
    class?: string;
    onSelect?: () => void;
    children?: Snippet;
    'aria-describedby'?: string;
  };

  interface Props {
    row?: Component<RowProps>;
    /** The caller shows the dialog: this list can be in a menu, which closes. */
    onEdit: (workspace: WorkspaceEntity) => void;
    onDelete: (workspace: WorkspaceEntity) => void;
    /** An action of a row goes to another page: a menu around the list closes. */
    onLeave?: () => void;
  }

  let { row: Row = WorkspaceRow, onEdit, onDelete, onLeave }: Props = $props();

  const uid = $props.id();
  const actionsHintId = `${uid}-actions-hint`;

  const workspacesQuery = createQuery(() => workspaceQueries.mine());
  const workspaces = $derived(workspacesQuery.data);
  const permissions = createWorkspacePermissions(
    () => workspaces?.map(workspace => workspace.id) ?? [],
  );

  /** Below this, all the rows show at once. */
  const FILTER_FROM = 6;
  let filter = $state('');
  let rowsArea = $state<HTMLElement | null>(null);

  /**
   * An instance admin sees its own workspaces first, then a few workspaces of the other users, the
   * last active first. The search of the others runs on the server, with the owner.
   */
  const seesAll = $derived(can(Permission.LIST_ALL_WORKSPACES));
  const shown = $derived(
    (workspaces ?? []).filter(workspace =>
      matchesSearch(
        filter,
        seesAll ? workspaceSearchFields(workspace) : [workspace.name, workspace.slug],
      ),
    ),
  );

  let searched = $state('');
  $effect(() => {
    const next = filter.trim();
    const timer = setTimeout(() => (searched = next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  });
  const othersQuery = createQuery(() =>
    workspaceQueries.all(
      { query: searched, order: 'activity', othersOnly: true, pageSize: OTHERS_LIMIT, pageToken: '' },
      { enabled: seesAll },
    ),
  );
  const others = $derived(seesAll ? (othersQuery.data?.items ?? []) : []);
  const othersPending = $derived(seesAll && (othersQuery.isPending || searched !== filter.trim()));
  const flipMs = $derived(motionDuration(200));
  const HEADING = 'px-2 pt-1.5 pb-0.5 text-[11px] font-medium text-muted-foreground';

  // The rows can arrive after the menu took the focus.
  const takeFocus: Attachment<HTMLInputElement> = element => element.focus();

  // A letter stays in the field: the type-ahead of a menu moves the focus to a row.
  const onFilterKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') return;
    event.stopPropagation();
    const first = rowsArea?.querySelector<HTMLElement>('[role="menuitem"]');
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      first?.focus();
    }
    if (event.key === 'Enter' && filter.trim()) {
      // Else the key goes on to the trigger, which takes the focus back and opens the menu again.
      event.preventDefault();
      first?.click();
    }
  };

  const ACTIONS = '[data-part="workspace-row-actions"]';
  /** The actions take the place of the check: on hover, on the row of the keyboard, on a phone. */
  const ACTIONS_CLASS = cn(
    'invisible col-start-1 row-start-1 flex gap-0.5 opacity-0 transition-[opacity,visibility] motion-reduce:transition-none',
    'group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100',
    'group-data-highlighted:visible group-data-highlighted:opacity-100',
    // A finger has no hover: the actions stay, beside the check.
    'pointer-coarse:visible pointer-coarse:col-start-2 pointer-coarse:opacity-100',
  );

  /** ArrowRight on a row goes into its actions. The menu keeps ArrowUp and ArrowDown. */
  const onRowsKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowRight' || !(event.target instanceof HTMLElement)) return;
    if (event.target.getAttribute('role') !== 'menuitem') return;
    const first = event.target.querySelector<HTMLElement>(`${ACTIONS} button`);
    if (!first) return;
    event.preventDefault();
    event.stopPropagation();
    first.focus();
  };

  const onActionsKeydown = (event: KeyboardEvent & { currentTarget: HTMLElement }) => {
    const { key, currentTarget } = event;
    if (key === 'Enter' || key === ' ') {
      // The row also answers these keys: only the button does here.
      event.stopPropagation();
      return;
    }
    const row = currentTarget.closest<HTMLElement>('[role="menuitem"]');
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'Home' || key === 'End') {
      // The menu moves from the row that gets the key: an action is no row, so the row gets it.
      event.preventDefault();
      event.stopPropagation();
      row?.focus();
      row?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      return;
    }
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') return;
    event.preventDefault();
    event.stopPropagation();
    const buttons = [...currentTarget.querySelectorAll('button')];
    const next = buttons.findIndex(button => button === event.target) + (key === 'ArrowRight' ? 1 : -1);
    if (next < 0) row?.focus();
    else buttons[next]?.focus();
  };

  const context = toRune(contextStore);
  const currentWorkspaceId = $derived(context().workspace.id);

  const selectWorkspace = (id: string, name: string, slug: string) => {
    contextStore.getState().setWorkspace(id, name, slug);
    navigateTo(workspaceUrl(slug));
  };

  const ownerLabel = (workspace: WorkspaceEntity): string | undefined =>
    workspace.owner &&
    t(workspaceMessages.ownedBy(ownerName(workspace.owner), ownerHint(workspace.owner)));
</script>

{#if !workspaces}
  {#each Array.from({ length: 3 }) as _, index (index)}
    <Row class="group">
      <div class="flex h-7 items-center gap-2 px-2">
        <Skeleton class="size-5 rounded-md" />
        <Skeleton class="h-4 w-24" />
      </div>
    </Row>
  {/each}
{:else}
  {#if seesAll || workspaces.length >= FILTER_FROM}
    {@const findLabel = t(
      seesAll ? workspaceMessages.findWorkspaceOrOwner : workspaceMessages.findWorkspace,
    )}
    <div class="px-1 pb-1">
      <SearchField
        size="sm"
        autofocus
        {@attach takeFocus}
        label={findLabel}
        placeholder={findLabel}
        bind:value={filter}
        onkeydown={onFilterKeydown}
      />
    </div>
  {/if}
  <p id={actionsHintId} class="sr-only">{t(workspaceMessages.rowActionsHint)}</p>
  <!-- `-m-1 p-1`: room for the focus ring of the last action. 264 px: the 256 px of rows and it. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={rowsArea}
    class="relative -m-1 max-h-66 overflow-y-auto p-1"
    onkeydown={onRowsKeydown}
  >
    {#if seesAll && shown.length > 0}
      <p class={HEADING} transition:unfold>{t(workspaceMessages.yourWorkspaces)}</p>
    {/if}
    {#each shown as workspace (workspace.id)}
      {@const canList = permissions.can(Permission.LIST_WORKSPACE_MEMBERS, workspace.id)}
      {@const canEdit = permissions.can(Permission.UPDATE_WORKSPACE, workspace.id)}
      {@const canDelete = permissions.can(Permission.DELETE_WORKSPACE, workspace.id)}
      {@const hasActions = canList || canEdit || canDelete}
      <Row
        aria-describedby={hasActions ? actionsHintId : undefined}
        class="group h-7 rounded-md px-2 py-0 transition-colors hover:bg-accent/70 motion-reduce:transition-none"
        onSelect={() => selectWorkspace(workspace.id, workspace.name, workspace.slug)}
      >
        <div class="flex w-full min-w-0 items-center gap-2">
          <WorkspaceIcon icon={workspace.icon} {imageUrl} size={20} />
          <span class="min-w-0 flex-1 truncate text-sm" title={workspace.name}>{workspace.name}</span>
          <!--
            The actions of a row show in place of the check, on hover and on the focus. They keep their room while they are invisible, so the name does not get shorter under
            the pointer.
          -->
          <div class="grid shrink-0 items-center justify-items-end">
            {#if workspace.id === currentWorkspaceId}
              <CheckIcon
                class={cn(
                  'col-start-1 row-start-1 size-4 text-foreground',
                  hasActions &&
                    'group-focus-within:invisible group-hover:invisible group-data-highlighted:invisible pointer-coarse:visible!',
                )}
                aria-label={t(workspaceMessages.current)}
              />
            {/if}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              data-part="workspace-row-actions"
              class={ACTIONS_CLASS}
              onkeydown={onActionsKeydown}
            >
              {#if canList}
                <IconButton
                  icon={UsersIcon}
                  tooltip={t(workspaceMessages.members)}
                  label={t(workspaceMessages.membersOf(workspace.name))}
                  onclick={event => {
                    event.stopPropagation();
                    // The members page reads the workspace from the context.
                    contextStore
                      .getState()
                      .setWorkspace(workspace.id, workspace.name, workspace.slug);
                    onLeave?.();
                    navigateTo(workspaceUrl(workspace.slug, 'access/members'));
                  }}
                  class="size-6"
                  iconClass="size-3.5"
                />
              {/if}
              {#if canEdit}
                <IconButton
                  icon={PencilIcon}
                  tooltip={t(workspaceMessages.edit)}
                  label={t(workspaceMessages.editNamed(workspace.name))}
                  onclick={event => {
                    event.stopPropagation();
                    onEdit(workspace);
                  }}
                  class="size-6"
                  iconClass="size-3.5"
                />
              {/if}
              {#if canDelete}
                <IconButton
                  icon={TrashIcon}
                  tooltip={t(workspaceMessages.delete)}
                  label={t(workspaceMessages.deleteNamed(workspace.name))}
                  onclick={event => {
                    event.stopPropagation();
                    onDelete(workspace);
                  }}
                  variant="destructive"
                  class="size-6"
                  iconClass="size-3.5"
                />
              {/if}
            </div>
          </div>
        </div>
      </Row>
    {:else}
      {#if filter.trim() && !seesAll}
        <p role="status" class="px-2 py-1.5 text-sm text-muted-foreground">
          {t(workspaceMessages.noWorkspaceMatch)}
        </p>
      {/if}
    {/each}
    {#if others.length > 0}
      <div in:unfold out:fold data-testid="other-workspaces">
        <p class={HEADING}>{t(workspaceMessages.otherWorkspaces)}</p>
        {#each others as workspace (workspace.id)}
          <div animate:flip={{ duration: flipMs }} in:unfold out:fold>
            <Row
              class="group h-auto rounded-md px-2 py-1 transition-colors hover:bg-accent/70 motion-reduce:transition-none"
              onSelect={() => selectWorkspace(workspace.id, workspace.name, workspace.slug)}
            >
              <div class="flex w-full min-w-0 items-center gap-2" title={ownerLabel(workspace)}>
                <WorkspaceIcon icon={workspace.icon} {imageUrl} size={20} />
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="truncate text-sm">{workspace.name}</span>
                  {#if workspace.owner}
                    <span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <IdentityAvatar profile={workspace.owner} size={16} />
                      <span class="truncate">{ownerName(workspace.owner)}</span>
                      <span class="sr-only">{ownerHint(workspace.owner)}</span>
                    </span>
                  {/if}
                </span>
                {#if workspace.id === currentWorkspaceId}
                  <CheckIcon
                    class="size-4 shrink-0 text-foreground"
                    aria-label={t(workspaceMessages.current)}
                  />
                {/if}
              </div>
            </Row>
          </div>
        {/each}
      </div>
    {/if}
    {#if seesAll && filter.trim() && shown.length === 0 && others.length === 0 && !othersPending}
      <p role="status" class="px-2 py-1.5 text-sm text-muted-foreground" in:unfold>
        {t(workspaceMessages.noWorkspaceMatch)}
      </p>
    {/if}
  </div>
  {#if seesAll}
    <Row
      class="h-7 rounded-md px-2 py-0 transition-colors hover:bg-accent/70 motion-reduce:transition-none"
      onSelect={() => navigateTo(allWorkspacesHref(filter))}
    >
      <div class="flex w-full min-w-0 items-center gap-2">
        <LayoutListIcon class="size-4 shrink-0 text-muted-foreground" />
        <span class="min-w-0 flex-1 truncate text-sm">{t(workspaceMessages.allWorkspaces)}</span>
        {#if othersQuery.data}
          <span class="shrink-0 text-xs text-muted-foreground tabular-nums">
            {shown.length + othersQuery.data.total}
          </span>
        {/if}
      </div>
    </Row>
  {/if}
{/if}
