<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import LockIcon from '@lucide/svelte/icons/lock';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { createMutation } from '@scylla/core-sdk';
  import {
    AddRow,
    CARD_LAYOUT_WIDTH_PX,
    ConfirmOperationAlertDialog,
    enter,
    ErrorState,
    exit,
    fold,
    ListSkeleton,
    MORPH_BOX_CLASS,
    morphHeight,
    RowActions,
    StatusShape,
    unfold,
  } from '@scylla/ui';
  import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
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
  import { t } from '@scylla/ui/i18n';
  import { tokenExpiryShape } from '@shared/presentation/presenters/token-labels.presenter.ts';
  import { cn } from '@scylla/ui/utils';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import { ciRuleText } from '@base/features/apps/domain/structs/ci-ref.struct.ts';
  import type { CiIdentityEntity } from '@base/features/apps/domain/entities/ci-identity.entity.ts';
  import type { CredentialRow } from '@base/features/apps/domain/structs/app-credentials.struct.ts';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { credentialMutations } from '@base/features/apps/presentation/app-credentials.queries.ts';
  import { credentialLabels } from '@base/features/apps/presentation/presenters/credential-labels.presenter.ts';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { appPageMessages as messages } from '@base/features/apps/presentation/messages/app-page.messages.ts';

  interface Props {
    appId: string;
    /** The credentials that loaded: a part of them when `failure` is set. */
    rows: CredentialRow[];
    /** A part of the credentials still loads: no row does not mean no credential. */
    loading: boolean;
    /** The API tokens or the CI identities did not load. */
    failure?: LoadFailure;
    /** Absent: the user may not add one. */
    onAdd?: () => void;
    /** The user may revoke or remove this credential. */
    canEnd: (row: CredentialRow) => boolean;
  }

  let { appId, rows, loading, failure, onAdd, canEnd }: Props = $props();

  const revokeToken = createMutation(() => credentialMutations.revokeToken(appId));
  const removeIdentity = createMutation(() => credentialMutations.removeCiIdentity(appId));
  const revokeKey = createMutation(() => appMutations.revokeKey());

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);
  const phone = new MediaQuery('(max-width: 639px)');
  /** The window is the guess before the measurement: a table would fade out on a phone. */
  const asCards = $derived(layout.measured ? layout.isCompact : phone.current);

  const keyOf = (row: CredentialRow) => `${row.kind}-${row.id}`;

  // While a new try runs, the rows that come wait for its end, with the error: the card then goes
  // from the error to the list in one move, not up for the first answer and down for the second.
  let known = new Set<string>();
  const shown = $derived.by(() => {
    if (failure?.retrying) return rows.filter(row => known.has(keyOf(row)));
    known = new Set(rows.map(keyOf));
    return rows;
  });

  /** The part in the box. The error keeps its part, and the focus of its button, when rows come. */
  const part = $derived.by(() => {
    if (failure) return 'failed';
    if (!asCards) return 'table';
    return shown.length > 0 ? 'cards' : 'none';
  });

  const ending = createDialogTarget<CredentialRow>();
  const now = new Date();

  const ICON = { token: KeyRoundIcon, ci: GitBranchIcon, key: LockIcon } as const;

  const live = (row: CredentialRow) =>
    row.kind === 'token' ? row.state !== 'revoked' : row.kind === 'key' ? !row.key.revokedAt : true;

  const identityBody = (identity: CiIdentityEntity) => {
    const rule = ciRuleText(identity);
    return rule.kind === 'branch'
      ? messages.removeIdentityBranchBody(identity.repository, rule.value)
      : messages.removeIdentityBody(identity.repository);
  };

  const confirm = $derived.by(() => {
    const row = ending.shown;
    if (!row) return null;
    if (row.kind === 'token') {
      return {
        title: t(messages.revokeTokenTitle(row.token.name)),
        body: t(messages.revokeTokenBody),
        label: t(messages.revoke),
      };
    }
    if (row.kind === 'ci') {
      return {
        title: t(
          messages.removeIdentityTitle(
            t(row.identity.provider === 'github' ? messages.github : messages.gitlab),
          ),
        ),
        body: t(identityBody(row.identity)),
        label: t(messages.remove),
      };
    }
    return { title: t(messages.revokeKeyTitle), body: t(messages.revokeKeyBody), label: t(messages.revoke) };
  });

  const end = () => {
    const row = ending.current;
    if (!row) return;
    const done = { onSuccess: ending.close };
    if (row.kind === 'token') revokeToken.mutate(row.id, done);
    else if (row.kind === 'ci') removeIdentity.mutate(row.id, done);
    else revokeKey.mutate({ appId, keyId: row.id }, done);
  };
</script>

{#snippet expiry(row: CredentialRow, text: string)}
  {@const state = row.kind === 'token' ? row.state : 'ok'}
  <span
    class={cn(
      'inline-flex items-center gap-1.5 text-xs',
      state === 'ok' ? 'text-muted-foreground' : 'text-foreground',
    )}
  >
    {#if row.kind === 'token'}
      <StatusShape state={tokenExpiryShape(state)} label={text} size={18} />
      <span aria-hidden="true">{text}</span>
    {:else}
      {text}
    {/if}
  </span>
{/snippet}

{#snippet noRow()}
  {#if loading}
    <!-- The sentence, invisible, gives its height to the bar: its lines change with the language. -->
    <div
      class="grid *:[grid-area:1/1] before:invisible before:content-[attr(data-text)] before:[grid-area:1/1]"
      data-text={t(messages.noCredential)}
    >
      <ListSkeleton rows={1} class="flex-1" rowClass="w-48 flex-1" />
    </div>
  {:else}
    {t(messages.noCredential)}
  {/if}
{/snippet}

{#snippet rowMenu(row: CredentialRow, name: string)}
  <RowActions {name} menu={live(row) && canEnd(row)}>
    <DropdownMenuItem variant="destructive" onSelect={() => ending.open(row)}>
      <Trash2Icon />
      {row.kind === 'ci' ? t(messages.remove) : t(messages.revoke)}
    </DropdownMenuItem>
  </RowActions>
{/snippet}

<Card {@attach layout.measure}>
  <CardHeader class="flex flex-row flex-wrap items-center justify-between gap-2">
    <CardTitle><h2>{t(messages.credentials)}</h2></CardTitle>
    {#if onAdd}
      <Button variant="outline" size="sm" onclick={onAdd}>
        <PlusIcon class="size-4" aria-hidden="true" />
        {t(messages.addCredential)}
      </Button>
    {/if}
  </CardHeader>
  <CardContent class="flex flex-col gap-3">
    <!-- One box for the error and the rows: its height moves once, from what it had to what comes. -->
    <div>
      <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
        {#key part}
          <div class="flex flex-col gap-3" in:enter out:exit>
            {#if failure}
              <ErrorState size="compact" {...failure} />
            {/if}
            {#if asCards && shown.length > 0}
              <div class="flex flex-col gap-2" in:unfold out:fold>
                {#each shown as row (keyOf(row))}
                  {@const labels = credentialLabels(row, now)}
                  {@const Icon = ICON[row.kind]}
                  <article
                    class={cn(
                      'flex flex-col gap-1 rounded-lg border p-3 text-xs',
                      !live(row) && 'text-muted-foreground',
                    )}
                    in:unfold
                    out:fold
                  >
                    <div class="flex items-center justify-between gap-2">
                      <span class="flex min-w-0 items-center gap-2 text-sm font-medium">
                        <Icon class="size-4 shrink-0" aria-hidden="true" />
                        <span class="truncate" data-hint={labels.name}>{labels.name}</span>
                      </span>
                      {@render rowMenu(row, labels.name)}
                    </div>
                    <span class="text-muted-foreground">{labels.kind}</span>
                    <span class="font-mono break-all">{labels.detail}</span>
                    <span class="text-muted-foreground">{labels.sub}</span>
                    {@render expiry(row, labels.expiry)}
                    <span class="text-muted-foreground">
                      {t(messages.lastUsedLine(row.lastUsedAt ? getRelativeTime(row.lastUsedAt) : t(messages.never)))}
                    </span>
                  </article>
                {/each}
              </div>
            {:else if asCards && !failure}
              <div class="rounded-lg border p-4 text-sm text-muted-foreground">
                {@render noRow()}
              </div>
            {:else if !asCards && (shown.length > 0 || !failure)}
              <!-- A row of a table cannot unfold: with one more or one less, a new table takes the place of the old one. -->
              <div class={MORPH_BOX_CLASS} {@attach morphHeight} in:unfold out:fold>
                {#key shown.length}
                  <div in:enter out:exit>
                    <TableFrame>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t(messages.credential)}</TableHead>
                            <TableHead>{t(messages.details)}</TableHead>
                            <TableHead>{t(messages.expiry)}</TableHead>
                            <TableHead>{t(messages.lastUsedColumn)}</TableHead>
                            <TableHead class="w-16">
                              <span class="sr-only">{t(messages.columnActions)}</span>
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {#each shown as row (keyOf(row))}
                            {@const labels = credentialLabels(row, now)}
                            {@const Icon = ICON[row.kind]}
                            <TableRow class={cn('h-14', !live(row) && 'text-muted-foreground')}>
                              <TableCell>
                                <span class="flex items-center gap-2 font-medium">
                                  <Icon class="size-4" aria-hidden="true" />
                                  {labels.name}
                                </span>
                                <span class="block text-xs text-muted-foreground">{labels.kind}</span>
                              </TableCell>
                              <TableCell>
                                <span class="block font-mono text-xs">{labels.detail}</span>
                                <span class="block text-xs text-muted-foreground">{labels.sub}</span>
                              </TableCell>
                              <TableCell>
                                {@render expiry(row, labels.expiry)}
                              </TableCell>
                              <TableCell class="text-xs">
                                {row.lastUsedAt ? getRelativeTime(row.lastUsedAt) : t(messages.never)}
                              </TableCell>
                              <TableCell>
                                {@render rowMenu(row, labels.name)}
                              </TableCell>
                            </TableRow>
                          {:else}
                            <TableRow>
                              <TableCell colspan={5} class="px-6 py-6 text-muted-foreground">
                                {@render noRow()}
                              </TableCell>
                            </TableRow>
                          {/each}
                        </TableBody>
                      </Table>
                    </TableFrame>
                  </div>
                {/key}
              </div>
            {/if}
          </div>
        {/key}
      </div>
      <AddRow
        label={t(messages.addCredential)}
        shown={!!onAdd && !loading && !failure && shown.length > 0}
        onclick={onAdd}
      />
    </div>
    <p class="text-xs text-muted-foreground">{t(messages.credentialsHint)}</p>
  </CardContent>
</Card>

<ConfirmOperationAlertDialog
  open={!!ending.current}
  onOpenChange={open => {
    if (!open) ending.close();
  }}
  title={confirm?.title ?? ''}
  description={confirm?.body}
  continueLabel={confirm?.label ?? ''}
  isLoading={revokeToken.isPending || removeIdentity.isPending || revokeKey.isPending}
  onContinue={end}
/>
