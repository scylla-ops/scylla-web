<script lang="ts">
  import { i18n } from '@lingui/core';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { ScyllaDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button, Checkbox, DialogFooter } from '@scylla/ui/primitives';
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
    open: boolean;
    /** It stays while the dialog closes: give `shown` of a dialog target. */
    user: UserEntity | null;
    onClose: () => void;
  }

  let { open, user, onClose }: Props = $props();

  const rolesQuery = createQuery(() => roleQueries.list(undefined, { enabled: open }));
  const change = createMutation(() => roleMutations.changeInstanceRoles());

  const roles = $derived((rolesQuery.data ?? []).filter(role => role.level === 'platform'));
  const held = $derived(
    new Set((user?.instanceRoles ?? []).map(role => role.key)),
  );

  let openings = 0;
  const opening = $derived(open ? ++openings : openings);
  /**
   * The keys the user changed, on top of what the user holds. Each opening starts with none, and
   * they stay while the dialog closes.
   */
  let toggled = $derived.by(() => {
    void opening;
    return new Set<string>();
  });

  const isChecked = (key: string): boolean => held.has(key) !== toggled.has(key);
  const name = $derived(user ? userName(user) : '');
  const chosen = $derived(roles.filter(role => isChecked(role.key)));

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

<ScyllaDialog
  {open}
  onOpenChange={next => {
    if (!next) onClose();
  }}
  title={i18n._(userMessages.instanceRolesOf(name))}
  description={i18n._(userMessages.instanceRolesHint(name))}
>
  <div class="flex flex-col gap-2">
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

  <div class="mt-4 rounded-xl bg-muted p-3">
    <p class="text-xs font-medium">{t(userMessages.afterYouSave)}</p>
    <p class="mt-1 text-xs text-muted-foreground">
      {chosen.length > 0
        ? i18n._(
            userMessages.afterYouSaveRoles(name, chosen.map(role => roleName(role)).join(', ')),
          )
        : i18n._(userMessages.afterYouSaveNone(name))}
    </p>
  </div>

  <DialogFooter>
    <Button variant="outline" data-dialog-dismiss onclick={onClose}>{t(userMessages.cancel)}</Button>
    <Button disabled={toggled.size === 0 || change.isPending} onclick={save}>
      {t(userMessages.save)}
    </Button>
  </DialogFooter>
</ScyllaDialog>
