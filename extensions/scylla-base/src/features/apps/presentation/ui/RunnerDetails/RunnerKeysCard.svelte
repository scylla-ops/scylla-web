<script lang="ts">
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { createMutation } from '@scylla/core-sdk';
  import {
    CARD_LAYOUT_WIDTH_PX,
    ConfirmOperationAlertDialog,
    FormDialog,
    FormItemType,
    RowActions,
    StatusShape,
    type FormItem,
  } from '@scylla/ui';
  import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DropdownMenuItem,
    DropdownMenuSeparator,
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
  import { cn } from '@scylla/ui/utils';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import type { AppKeyEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  interface Props {
    runnerId: string;
    keys: AppKeyEntity[];
    /** Absent: the user may not make a join code. */
    onNewCode?: () => void;
    /** `rename_app_key`, or the creator of the runner. */
    canRename: boolean;
    /** `revoke_app_key`, or the creator of the runner. */
    canRevoke: boolean;
    /** The tour points here to run the runner when no connect card shows. */
    tourAnchor?: boolean;
  }

  let { runnerId, keys, onNewCode, canRename, canRevoke, tourAnchor = false }: Props = $props();

  const rename = createMutation(() => appMutations.renameKey());
  const revoke = createMutation(() => appMutations.revokeKey());

  const renaming = createDialogTarget<AppKeyEntity>();
  const revoking = createDialogTarget<AppKeyEntity>();

  const nameOf = (key: AppKeyEntity) => key.label || t(messages.unnamed);

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);

  const renameItems = $derived<readonly FormItem<'label'>[]>([
    {
      id: 'label',
      label: t(messages.keyName),
      description: t(messages.renameHint),
      defaultValue: renaming.shown?.label ?? '',
      type: FormItemType.Input,
      inputType: 'text',
      autocomplete: 'off',
    },
  ]);

  const submitRename = ({ label }: { label: string }) => {
    if (!renaming.current) return;
    rename.mutate(
      { appId: runnerId, keyId: renaming.current.id, label },
      { onSuccess: renaming.close },
    );
  };
</script>

{#snippet keyMenu(key: AppKeyEntity)}
  <RowActions name={nameOf(key)} menu={(canRename || canRevoke) && !key.revokedAt}>
    {#if canRename}
      <DropdownMenuItem onSelect={() => renaming.open(key)}>
        <PencilIcon />
        {t(messages.rename)}
      </DropdownMenuItem>
    {/if}
    {#if canRename && canRevoke}
      <DropdownMenuSeparator />
    {/if}
    {#if canRevoke}
      <DropdownMenuItem variant="destructive" onSelect={() => revoking.open(key)}>
        <Trash2Icon />
        {t(messages.revoke)}
      </DropdownMenuItem>
    {/if}
  </RowActions>
{/snippet}

<Card data-tour={tourAnchor ? 'runner-run' : undefined} {@attach layout.measure}>
  <CardHeader class="flex flex-row flex-wrap items-center justify-between gap-2">
    <CardTitle><h2>{t(messages.keys)}</h2></CardTitle>
    {#if onNewCode}
      <Button variant="outline" size="sm" onclick={onNewCode}>
        <KeyRoundIcon class="size-4" aria-hidden="true" />
        {t(messages.newJoinCode)}
      </Button>
    {/if}
  </CardHeader>
  <CardContent class="flex flex-col gap-3">
    {#if layout.isCompact}
      <ul class="flex flex-col gap-3">
        {#each keys as key (key.id)}
          <li class="flex items-start justify-between gap-2 text-sm">
            <div class={cn('min-w-0', key.revokedAt && 'text-muted-foreground')}>
              <p class="truncate" data-hint={nameOf(key)}>{nameOf(key)}</p>
              <p class="text-xs text-muted-foreground">
                <span class="font-mono">{key.id.slice(-10).toUpperCase()}</span> ·
                {key.revokedAt
                  ? t(messages.revokedOn(formatDay(key.revokedAt)))
                  : `${t(messages.active)} · ${formatDay(key.createdAt)}`}
              </p>
            </div>
            {@render keyMenu(key)}
          </li>
        {:else}
          <li class="text-sm text-muted-foreground">{t(messages.noKey)}</li>
        {/each}
      </ul>
    {:else}
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t(messages.keyName)}</TableHead>
            <TableHead>{t(messages.key)}</TableHead>
            <TableHead>{t(messages.added)}</TableHead>
            <TableHead>{t(messages.state)}</TableHead>
            <TableHead class="w-16">
              <span class="sr-only">{t(messages.columnActions)}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {#each keys as key (key.id)}
            <TableRow class={cn('h-14', key.revokedAt && 'text-muted-foreground')}>
              <TableCell>{nameOf(key)}</TableCell>
              <TableCell class="font-mono text-xs">{key.id.slice(-10).toUpperCase()}</TableCell>
              <TableCell>{formatDay(key.createdAt)}</TableCell>
              <TableCell>
                {@const keyState = key.revokedAt
                  ? t(messages.revokedOn(formatDay(key.revokedAt)))
                  : t(messages.active)}
                <span class="inline-flex items-center gap-1.5">
                  <StatusShape
                    state={key.revokedAt ? 'cancelled' : 'success'}
                    label={keyState}
                    size={20}
                  />
                  <span aria-hidden="true">{keyState}</span>
                </span>
              </TableCell>
              <TableCell>
                {@render keyMenu(key)}
              </TableCell>
            </TableRow>
          {:else}
            <TableRow>
              <TableCell colspan={5} class="px-6 py-6 text-muted-foreground">
                {t(messages.noKey)}
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </TableFrame>
    {/if}
    <p class="text-xs text-muted-foreground">{t(messages.keysHint)}</p>
  </CardContent>
</Card>

<FormDialog
  open={renaming.current !== null}
  onOpenChange={next => {
    if (!next) renaming.close();
  }}
  title={t(messages.renameTitle)}
  items={renameItems}
  submitLabel={t(messages.rename)}
  pendingLabel={t(messages.rename)}
  isPending={rename.isPending}
  onSubmit={submitRename}
/>

<ConfirmOperationAlertDialog
  open={revoking.current !== null}
  onOpenChange={next => {
    if (!next) revoking.close();
  }}
  title={t(messages.revokeTitle)}
  description={t(messages.revokeBody)}
  continueLabel={t(messages.revoke)}
  isLoading={revoke.isPending}
  onContinue={() => {
    if (revoking.current)
      revoke.mutate(
        { appId: runnerId, keyId: revoking.current.id },
        { onSuccess: revoking.close },
      );
  }}
/>
