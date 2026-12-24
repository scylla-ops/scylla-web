<script lang="ts">
  import KeySquareIcon from '@lucide/svelte/icons/key-square';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { contextStore, onOpenRequest } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    CARD_LAYOUT_WIDTH_PX,
    AddRow,
    ConfirmOperationAlertDialog,
    EmptyState,
    ErrorState,
    ListSkeleton,
    RowActions,
    StatusShape,
  } from '@scylla/ui';
  import {
    Button,
    DropdownMenuItem,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import { createCompactContainer, createDialogTarget } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { expiryStateOf, type ApiToken } from '@shared/domain/structs/api-token.struct.ts';
  import {
    tokenExpiryShape,
    tokenExpiryText,
    tokenLimitsText,
  } from '@shared/presentation/presenters/token-labels.presenter.ts';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import {
    personalTokenMutations,
    personalTokenQueries,
  } from '@base/features/user/presentation/personal-tokens.queries.ts';
  import { personalTokensMessages as messages } from '@base/features/user/presentation/messages/personal-tokens.messages.ts';
  import SettingsSection from '@base/features/user/presentation/ui/components/SettingsSection.svelte';
  import NewPersonalTokenDialog from './NewPersonalTokenDialog.svelte';

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const workspaceName = $derived(context().workspace.name ?? '');

  const mine = createQuery(() => personalTokenQueries.mine());
  const failure = $derived(titledLoadFailureOf(mine, messages.loadError));
  const revoke = createMutation(() => personalTokenMutations.revoke());

  let newOpen = $state(false);
  const revoking = createDialogTarget<ApiToken>();

  const now = new Date();
  const enabled = $derived(mine.data?.enabled ?? true);
  // `?add`: the "New personal token" of the search bar. The page of a link still loads: the server
  // can have the tokens turned off.
  let requested = $state(false);
  onOpenRequest('add', () => (requested = true));
  $effect(() => {
    if (!requested || !mine.data) return;
    requested = false;
    if (enabled) newOpen = true;
  });
  const refusedHere = $derived(mine.data?.refusedWorkspaceIds.includes(workspaceId) ?? false);
</script>

{#snippet tokenMenu(token: ApiToken)}
  <RowActions name={token.name} menu={expiryStateOf(token, now) !== 'revoked'}>
    <DropdownMenuItem variant="destructive" onSelect={() => revoking.open(token)}>
      <Trash2Icon />
      {t(messages.revoke)}
    </DropdownMenuItem>
  </RowActions>
{/snippet}

{#snippet expiry(token: ApiToken)}
  {@const state = expiryStateOf(token, now)}
  {#if !enabled}
    <span class="text-muted-foreground">{t(messages.turnedOff)}</span>
  {:else}
    <span
      class="flex items-center gap-2"
    >
      <StatusShape
        state={tokenExpiryShape(state)}
        label={tokenExpiryText(token, state, now)}
        size={18}
      />
      <span aria-hidden="true">{tokenExpiryText(token, state, now)}</span>
    </span>
  {/if}
{/snippet}

{#snippet newTokenButton()}
  {#if enabled && mine.data}
    <Button onclick={() => (newOpen = true)}>
      <PlusIcon class="size-4" aria-hidden="true" />
      {t(messages.newToken)}
    </Button>
  {/if}
{/snippet}

<SettingsSection
  title={t(messages.title)}
  description={t(messages.description)}
  action={newTokenButton}
>
  <div class="flex flex-col gap-4" {@attach layout.measure}>
    {#if !enabled}
      <div
        class="flex items-center gap-3 rounded-lg border border-warning/60 bg-warning/10 p-3"
        role="status"
      >
        <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
        <div>
          <p class="text-sm font-medium">{t(messages.offServerTitle)}</p>
          <p class="text-xs text-muted-foreground">{t(messages.offServerBody)}</p>
        </div>
      </div>
    {:else if refusedHere}
      <div
        class="flex items-center gap-3 rounded-lg border border-warning/60 bg-warning/10 p-3"
        role="status"
      >
        <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
        <div>
          <p class="text-sm font-medium">{t(messages.offWorkspaceTitle)}</p>
          <p class="text-xs text-muted-foreground">{t(messages.offWorkspaceBody(workspaceName))}</p>
        </div>
      </div>
    {/if}

    {#if failure}
      <ErrorState size="compact" {...failure} />
    {:else if !mine.data}
      <ListSkeleton rows={3} rowClass="h-14 w-full rounded-xl" />
    {:else if mine.data.tokens.length === 0}
      <EmptyState
        class="min-h-56"
        icon={KeySquareIcon}
        title={t(messages.empty)}
        action={enabled ? { label: t(messages.newToken), onSelect: () => (newOpen = true) } : undefined}
      />
    {:else}
      <div>
        {#if layout.isCompact}
          <div class="flex flex-col gap-3">
            {#each mine.data.tokens as token (token.id)}
              <article class="flex flex-col gap-2 rounded-xl border p-4 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate text-sm font-medium" data-hint={token.name}>{token.name}</span>
                  {@render tokenMenu(token)}
                </div>
                <span>{tokenLimitsText(token.limits)}</span>
                {@render expiry(token)}
                <span class="text-muted-foreground">
                  {t(messages.lastUsedLine(token.lastUsedAt ? getRelativeTime(token.lastUsedAt) : t(messages.never)))}
                </span>
              </article>
            {/each}
          </div>
        {:else}
          <TableFrame>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t(messages.columnToken)}</TableHead>
                  <TableHead>{t(messages.columnLimits)}</TableHead>
                  <TableHead>{t(messages.columnExpiry)}</TableHead>
                  <TableHead>{t(messages.columnLastUsed)}</TableHead>
                  <TableHead class="w-16">
                    <span class="sr-only">{t(messages.columnActions)}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {#each mine.data.tokens as token (token.id)}
                  <TableRow class="h-14">
                    <TableCell>
                      <span class="block font-medium">{token.name}</span>
                      <span class="block font-mono text-xs text-muted-foreground">{token.hint}</span>
                    </TableCell>
                    <TableCell class="text-xs">{tokenLimitsText(token.limits)}</TableCell>
                    <TableCell class="text-xs">
                      {@render expiry(token)}
                    </TableCell>
                    <TableCell class="text-xs text-muted-foreground">
                      {token.lastUsedAt ? getRelativeTime(token.lastUsedAt) : t(messages.never)}
                    </TableCell>
                    <TableCell>
                      {@render tokenMenu(token)}
                    </TableCell>
                  </TableRow>
                {/each}
              </TableBody>
            </Table>
          </TableFrame>
        {/if}
        <AddRow label={t(messages.newToken)} shown={enabled} onclick={() => (newOpen = true)} />
      </div>
      <p class="text-xs text-muted-foreground">{t(messages.hint)}</p>
    {/if}
  </div>
</SettingsSection>

<NewPersonalTokenDialog open={newOpen} setOpen={open => (newOpen = open)} {workspaceId} />

<ConfirmOperationAlertDialog
  open={!!revoking.current}
  onOpenChange={open => {
    if (!open) revoking.close();
  }}
  title={t(messages.revokeTitle(revoking.shown?.name ?? ''))}
  description={t(messages.revokeBody)}
  continueLabel={t(messages.revoke)}
  isLoading={revoke.isPending}
  onContinue={() => {
    if (revoking.current) revoke.mutate(revoking.current.id, { onSuccess: revoking.close });
  }}
/>
