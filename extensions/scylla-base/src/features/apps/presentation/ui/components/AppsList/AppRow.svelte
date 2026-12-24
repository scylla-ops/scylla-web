<script lang="ts">
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import LockIcon from '@lucide/svelte/icons/lock';
  import { createQuery } from '@scylla/core-sdk';
  import { enter } from '@scylla/ui';
  import {
    Badge,
    Skeleton,
    TABLE_NAME_COLUMN_CLASS,
    TABLE_TEXT_COLUMN_CLASS,
    TableCell,
    TableRow,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import { getRelativeTime, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { roleLabel } from '@base/features/access';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import {
    credentialRows,
    lastUsedOf,
  } from '@base/features/apps/domain/structs/app-credentials.struct.ts';
  import {
    mainCredential,
    type HeldRole,
  } from '@base/features/apps/domain/structs/app-list.struct.ts';
  import { credentialQueries } from '@base/features/apps/presentation/app-credentials.queries.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import { credentialSummary } from '@base/features/apps/presentation/presenters/credential-labels.presenter.ts';
  import { appsListMessages as messages } from '@base/features/apps/presentation/messages/apps-list.messages.ts';
  import AppRowMenu from '../AppRowMenu/AppRowMenu.svelte';

  interface Props {
    app: AppEntity;
    /** `undefined`: the user may not read the roles, so there is no such column. */
    roles?: readonly HeldRole[];
    showRoles: boolean;
    canReadApp: boolean;
    /** A card on a phone: no table fits there. */
    asCard?: boolean;
    onOpen: () => void;
    onDisable?: () => void;
    onEnable?: () => void;
    onDelete?: () => void;
  }

  let {
    app,
    roles,
    showRoles,
    canReadApp,
    asCard = false,
    onOpen,
    onDisable,
    onEnable,
    onDelete,
  }: Props = $props();

  const ICONS = { token: KeyRoundIcon, ci: GitBranchIcon, key: LockIcon } as const;

  const credentials = createQuery(() => credentialQueries.allOf(app.id, canReadApp));

  // Without the right to read the app there is no such call: the card has no line for it.
  const credentialsWait = $derived(canReadApp && credentials.isPending);

  const now = new Date();
  const rows = $derived(
    credentials.data
      ? credentialRows(
          credentials.data.tokens,
          credentials.data.identities,
          credentials.data.keys,
          now,
        )
      : [],
  );
  const main = $derived(mainCredential(rows));
  const summary = $derived(main ? credentialSummary(main.row, now) : null);
  const lastUsed = $derived(lastUsedOf(rows));
  const [firstRole, ...otherRoles] = $derived(
    (roles ?? []).map(role => t(messages.roleOn(roleLabel(role.role), role.on))),
  );
  const cardLastUse = $derived.by(() => {
    if (lastUsed) return t(messages.lastUsedWhen(getRelativeTime(lastUsed.lastUsedAt)));
    return credentials.data ? t(messages.neverUsed) : '';
  });
  const cardRole = $derived(
    firstRole && (credentialsWait || cardLastUse) ? `${firstRole} · ` : firstRole,
  );
</script>

{#snippet credential()}
  {#if main && summary}
    {@const Icon = ICONS[main.row.kind]}
    <span class="flex min-w-0 items-center gap-2 text-xs">
      <Icon
        class={cn(
          'size-4 shrink-0',
          summary.tone === 'warning' && 'text-warning-strong',
          summary.tone === 'danger' && 'text-destructive',
        )}
        aria-hidden="true"
      />
      <span class="truncate" data-hint={summary.text}>{summary.text}</span>
      {#if main.others > 0}
        <span class="text-muted-foreground">+{main.others}</span>
      {/if}
    </span>
  {:else if credentials.data}
    <span class="text-xs text-muted-foreground">{t(messages.noCredential)}</span>
  {:else if credentials.isPending === false}
    <span class="text-muted-foreground">{NO_VALUE}</span>
  {/if}
{/snippet}

{#snippet lastUse()}
  {#if lastUsed}
    {getRelativeTime(lastUsed.lastUsedAt)}
  {:else if credentials.data}
    {t(messages.never)}
  {:else if credentials.isPending === false}
    –
  {/if}
{/snippet}

{#if asCard}
  <article
    data-context-menu-target
    class="flex flex-col gap-2 rounded-xl border p-4 text-sm data-[context-menu=open]:bg-muted/40"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="flex min-w-0 items-center gap-2">
        <IdentityAvatar profile={runnerProfile(app)} kind="app" size={24} />
        <button
          type="button"
          class="min-w-0 truncate text-left font-mono font-medium hover:underline"
          data-hint={app.name}
          onclick={onOpen}
        >
          {app.name}
        </button>
      </span>
      <span class="flex shrink-0 items-center gap-1">
        {#if app.disabledAt}
          <Badge variant="outline">{t(messages.disabled)}</Badge>
        {/if}
        <AppRowMenu {app} openLabel={t(messages.openApp)} {onOpen} {onDisable} {onEnable} {onDelete} />
      </span>
    </div>
    <!-- The two lines keep their room while their calls wait: the card has one height. -->
    {#if canReadApp}
      <div class="flex min-h-4 items-center gap-2 text-xs">
        {#if credentialsWait}
          <Skeleton class="size-4 shrink-0" />
          <Skeleton class="h-3 w-48" />
        {:else}
          <div class="min-w-0" in:enter>{@render credential()}</div>
        {/if}
      </div>
    {/if}
    <div class={cn('text-xs text-muted-foreground', (canReadApp || showRoles) && 'min-h-4')}>
      {cardRole}{#if credentialsWait}<Skeleton
          class="inline-block h-3 w-28 align-middle"
        />{:else if cardLastUse}<span class="inline-block" in:enter>{cardLastUse}</span>{/if}
    </div>
  </article>
{:else}
<TableRow class="h-14">
  <TableCell class={TABLE_NAME_COLUMN_CLASS}>
    <span class="flex items-center gap-2">
      <IdentityAvatar profile={runnerProfile(app)} kind="app" />
      <button
        type="button"
        class="min-w-0 truncate font-mono font-medium hover:underline"
        data-hint={app.name}
        onclick={onOpen}
      >
        {app.name}
      </button>
      {#if app.disabledAt}
        <Badge variant="outline" class="shrink-0">{t(messages.disabled)}</Badge>
      {/if}
    </span>
  </TableCell>
  <TableCell class={TABLE_TEXT_COLUMN_CLASS}>
    {@render credential()}
  </TableCell>
  {#if showRoles}
    <TableCell
      class={cn('truncate', TABLE_TEXT_COLUMN_CLASS)}
      data-hint={[firstRole, ...otherRoles].filter(Boolean).join(', ')}
    >
      {#if firstRole}
        {firstRole}
        {#if otherRoles.length > 0}
          <span class="text-xs text-muted-foreground">+{otherRoles.length}</span>
        {/if}
      {:else if roles}
        <span class="text-muted-foreground">{t(messages.noRole)}</span>
      {/if}
    </TableCell>
  {/if}
  <TableCell class="text-xs text-muted-foreground @max-3xl:hidden">
    {@render lastUse()}
  </TableCell>
  <TableCell>
    <AppRowMenu {app} openLabel={t(messages.openApp)} {onOpen} {onDisable} {onEnable} {onDelete} />
  </TableCell>
</TableRow>
{/if}
