<script lang="ts">
  import { i18n } from '@lingui/core';
  import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
  import { enter, ErrorState, ListSkeleton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button, Checkbox, DialogFooter, Skeleton } from '@scylla/ui/primitives';
  import { userName } from '@shared/presentation/ui';
  import {
    OriginTag,
    roleDescription,
    roleMutations,
    roleName,
    roleQueries,
  } from '@base/features/roles';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  interface Props {
    user: UserEntity | null;
    onClose: () => void;
  }

  let { user, onClose }: Props = $props();

  const rolesQuery = createQuery(() => roleQueries.list());
  const retrying = $derived(!rolesQuery.data && isRetrying(rolesQuery));
  const failed = $derived(retrying || (!rolesQuery.data && rolesQuery.isError));
  const change = createMutation(() => roleMutations.changeInstanceRoles());

  const roles = $derived((rolesQuery.data ?? []).filter(role => role.level === 'platform'));
  const held = $derived(
    new Set((user?.instanceRoles ?? []).map(role => role.key)),
  );

  /** The keys the user changed, on top of what the user holds. */
  let toggled = $state.raw<ReadonlySet<string>>(new Set());

  const isChecked = (key: string): boolean => held.has(key) !== toggled.has(key);
  const name = $derived(user ? userName(user) : '');
  const chosen = $derived(roles.filter(role => isChecked(role.key)));

  const summary = $derived(
    chosen.length > 0
      ? i18n._(userMessages.afterYouSaveRoles(name, chosen.map(role => roleName(role)).join(', ')))
      : i18n._(userMessages.afterYouSaveNone(name)),
  );

  const flip = (key: string) => {
    toggled = toggled.has(key)
      ? new Set([...toggled].filter(other => other !== key))
      : new Set([...toggled, key]);
  };

  const save = () => {
    if (!user) return;
    const changed = roles.filter(role => toggled.has(role.key));
    change.mutate(
      {
        userId: user.id,
        give: changed.filter(role => !held.has(role.key)).map(role => role.grantName),
        takeBack: changed.filter(role => held.has(role.key)).map(role => role.grantName),
      },
      { onSuccess: onClose },
    );
  };
</script>

<!-- Two whole rows in each state: the dialog keeps its size when the roles arrive. On a
  phone, the description or the name takes two lines. -->
<div class="relative -m-1 h-46 overflow-y-auto p-1 sm:h-37" data-part="instance-roles">
  {#if failed}
    <ErrorState
      size="compact"
      title={t(userMessages.rolesLoadFailed)}
      onRetry={() => void rolesQuery.refetch()}
      {retrying}
      class="min-h-full justify-center py-0"
    />
  {:else if rolesQuery.isLoading}
    <ListSkeleton rows={2} rowClass="h-[5.125rem] w-full rounded-xl sm:h-[4.125rem]" />
  {:else}
    <div in:enter class="flex flex-col gap-2">
      {#each roles as role (role.key)}
        {@const checked = isChecked(role.key)}
        <label
          class="flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40 {checked
            ? 'border-primary'
            : ''}"
        >
          <Checkbox
            {checked}
            aria-label={roleName(role)}
            onCheckedChange={() => flip(role.key)}
          />
          <span class="flex min-w-0 flex-col gap-1">
            <span class="flex items-center gap-2 text-sm font-medium">
              <span class="min-w-0">{roleName(role)}</span>
              <OriginTag builtin={role.builtin} />
            </span>
            <span class="text-xs text-muted-foreground">{roleDescription(role)}</span>
          </span>
        </label>
      {/each}
    </div>
  {/if}
</div>

<div class="mt-4 rounded-xl bg-muted p-3">
  <p class="text-xs font-medium">{t(userMessages.afterYouSave)}</p>
  <!-- The room of three roles in French: a tick does not move the footer. -->
  <div
    class="mt-1 min-h-16 text-xs text-muted-foreground sm:min-h-8"
    data-part="instance-roles-summary"
  >
    {#if rolesQuery.data}
      <p in:enter class="line-clamp-4 sm:line-clamp-2" title={summary}>{summary}</p>
    {:else if !failed}
      <!-- The list above says that the roles load: this line is only its shape. -->
      <Skeleton class="my-0.5 h-3 w-2/3" />
    {/if}
  </div>
</div>

<DialogFooter>
  <Button variant="outline" data-dialog-dismiss onclick={onClose}>{t(userMessages.cancel)}</Button>
  <Button disabled={toggled.size === 0 || change.isPending} onclick={save}>
    {t(userMessages.save)}
  </Button>
</DialogFooter>
