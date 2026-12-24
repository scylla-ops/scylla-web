<script lang="ts">
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    createFieldErrors,
    enter,
    ErrorState,
    FieldMessage,
    ListSkeleton,
    ScyllaDialog,
    SearchSelect,
    SubmitButton,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { Badge, Button, DialogFooter, Label } from '@scylla/ui/primitives';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import {
    deleteTitle,
    holdersOnDelete,
    moreHolders,
    rolesMessages,
  } from '../../messages/roles.messages.ts';
  import { holderStack } from '../../presenters/holder-stack.presenter.ts';
  import { roleName } from '../../role-labels.ts';
  import { roleMutations, roleQueries } from '../../roles.queries.ts';

  interface Props {
    role: RoleEntity;
    /** The workspace of the list of the page. */
    workspaceId?: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDeleted: () => void;
  }

  let { role, workspaceId, open, onOpenChange, onDeleted }: Props = $props();

  const hasHolders = $derived(role.holderCount > 0);
  const holdersQuery = createQuery(() =>
    roleQueries.holders(role.key, workspaceId, { enabled: open && hasHolders }),
  );
  const rolesQuery = createQuery(() => roleQueries.list(workspaceId, { enabled: open }));
  const rolesFailure = $derived(titledLoadFailureOf(rolesQuery, rolesMessages.loadError));
  const remove = createMutation(() => roleMutations.remove());

  /** The same level and the same holders. The roles Instance admin and Workspace owner are not targets. */
  const targets = $derived(
    (rolesQuery.data ?? []).filter(
      other =>
        other.key !== role.key &&
        other.level === role.level &&
        other.holder === role.holder &&
        other.key !== 'instance-admin' &&
        other.key !== 'owner',
    ),
  );

  const targetChoices = $derived(
    targets.map(other => ({ value: other.grantName, label: roleName(other) })),
  );

  let target = $state('');
  const chosen = $derived(targets.find(other => other.grantName === target));

  /** Two rows of two: the names only illustrate the count, so they do not scroll. */
  const MAX_CHIPS = 4;
  const stack = $derived.by(() => {
    if (!holdersQuery.data) return undefined;
    const all = holderStack(holdersQuery.data, MAX_CHIPS);
    // "+N" takes the place of the last name.
    return all.more > 0 ? holderStack(holdersQuery.data, MAX_CHIPS - 1) : all;
  });
  const uid = $props.id();
  let content = $state<HTMLElement | null>(null);
  const errors = createFieldErrors(() => ({
    target: hasHolders && !chosen && rolesMessages.needsRole,
  }));

  /** From the click until a refusal: after a success the dialog is still on the page that leaves. */
  let sending = $state(false);

  /** The list reloads first and unmounts the page: a callback of `mutate` would not run. */
  const confirm = async () => {
    if (sending || !errors.check(content)) return;
    sending = true;
    try {
      await remove.mutateAsync({ id: role.key, ...(hasHolders ? { moveTo: target } : {}) });
      onDeleted();
    } catch {
      // The global mutation handler toasts the error. The dialog stays open.
      sending = false;
    }
  };
</script>

<ScyllaDialog {open} {onOpenChange} busy={sending} title={t(deleteTitle(roleName(role)))}>
  <div bind:this={content} class="flex flex-col gap-4">
    {#if hasHolders}
      <p class="text-sm text-muted-foreground">{t(holdersOnDelete(role.holderCount))}</p>
      <!-- The count gives the number of rows: the dialog keeps its size when the names arrive. An
        old count can give fewer rows than the names take: the box clips them. -->
      <div
        class={cn('overflow-hidden', role.holderCount > 2 ? 'h-13' : 'h-5.5')}
        data-part="holder-names"
      >
        {#if stack}
          <ul
            in:enter
            aria-label={t(rolesMessages.holders)}
            class={cn('grid justify-items-start gap-2', role.holderCount > 1 && 'grid-cols-2')}
          >
            {#each stack.shown as holder (holder.actorId)}
              <li class="flex max-w-full min-w-0">
                <Badge variant="secondary" size="md" class="max-w-full">
                  <span class="-my-px truncate py-px" data-hint={holder.displayName}>{holder.displayName}</span>
                </Badge>
              </li>
            {/each}
            {#if stack.more > 0}
              <li class="flex">
                <Badge variant="secondary" size="md">{t(moreHolders(stack.more))}</Badge>
              </li>
            {/if}
          </ul>
        {:else if holdersQuery.isError}
          <p in:enter class="text-sm text-muted-foreground">{t(rolesMessages.holderNamesFailed)}</p>
        {:else}
          <ListSkeleton
            rows={Math.min(role.holderCount, MAX_CHIPS)}
            class={role.holderCount > 1 ? 'grid grid-cols-2' : undefined}
            rowClass="h-5.5 w-24 rounded-full"
          />
        {/if}
      </div>
      {#if rolesFailure}
        <ErrorState size="compact" {...rolesFailure} />
      {:else}
        <div class="flex flex-col gap-2">
          <Label>{t(rolesMessages.moveHoldersTo)}</Label>
          <SearchSelect
            options={targetChoices}
            bind:value={target}
            loading={rolesQuery.isLoading}
            placeholder={t(rolesMessages.chooseRole)}
            aria-label={t(rolesMessages.moveHoldersTo)}
            aria-invalid={!!errors.errorOf('target')}
            aria-describedby={errors.errorOf('target') ? `${uid}-error` : undefined}
          />
          <FieldMessage id="{uid}-error" message={errors.errorOf('target')} />
          <p class="text-xs text-muted-foreground">{t(rolesMessages.moveHoldersHint)}</p>
        </div>
      {/if}
    {:else}
      <p class="text-sm text-muted-foreground">{t(rolesMessages.deleteHint)}</p>
    {/if}
    <DialogFooter>
      <Button
        variant="outline"
        data-dialog-dismiss
        disabled={sending}
        onclick={() => onOpenChange(false)}
      >
        {t(rolesMessages.cancel)}
      </Button>
      <SubmitButton
        variant="destructive"
        label={t(hasHolders ? rolesMessages.moveAndDelete : rolesMessages.deleteRole)}
        pending={sending}
        blocked={hasHolders && !!rolesFailure}
        onclick={() => void confirm()}
      />
    </DialogFooter>
  </div>
</ScyllaDialog>
