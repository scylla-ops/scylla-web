<script lang="ts">
  import { onDestroy } from 'svelte';
  import { can, Permission } from '@platform/authz';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    accessMutations,
    accessQueries,
    type MemberRoleEntity,
    type ObjectRef,
  } from '@base/features/access';
  import { roleQueries, type RoleLevel } from '@base/features/roles';
  import { enter, ErrorState, ListSkeleton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { toast } from '@scylla/ui/utils';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
  import {
    lastRoleWarning,
    membershipMessages,
    removeFrom,
    rolesIn,
  } from '../../../messages/membership.messages.ts';
  import {
    otherScopes,
    roleChoices,
    type RoleChoice,
  } from '../../../presenters/role-choices.presenter.ts';
  import OtherScopes from './OtherScopes.svelte';
  import RoleChoiceRow from './RoleChoiceRow.svelte';

  interface Props {
    actorId: string;
    holder: 'people' | 'apps';
    name: string;
    scopeName: string;
    roles: readonly MemberRoleEntity[];
    otherRoles: readonly MemberRoleEntity[];
    workspaceId: string;
    object: ObjectRef;
    onClose: () => void;
    onChanged: () => unknown;
    onOutside: (() => void) | undefined;
  }

  let {
    actorId,
    holder,
    name,
    scopeName,
    roles,
    otherRoles,
    workspaceId,
    object,
    onClose,
    onChanged,
    onOutside,
  }: Props = $props();

  const level = $derived<RoleLevel>(object.kind === 'project' ? 'project' : 'workspace');
  const rolesQuery = createQuery(() => roleQueries.list(workspaceId));
  const catalogQuery = createQuery(() => roleQueries.catalog());
  const heldQuery = createQuery(() => accessQueries.held(object));
  const grant = createMutation(() => ({
    ...accessMutations.grant(),
    meta: { showsOwnError: true },
  }));
  const revoke = createMutation(() => ({
    ...accessMutations.revoke(),
    meta: { showsOwnError: true },
  }));

  const loadFailure = $derived(titledLoadFailureOf(rolesQuery, membershipMessages.rolesLoadFailed));
  const loading = $derived(
    [rolesQuery.isLoading, catalogQuery.isLoading, heldQuery.isLoading].some(Boolean),
  );
  const options = $derived(
    (rolesQuery.data ?? []).filter(role => role.level === level && role.holder === holder),
  );
  const choices = $derived(
    roleChoices(
      options,
      roles,
      // Without the list of the permissions, a role can look locked when it is not: the server refuses.
      catalogQuery.data ? heldQuery.data : undefined,
      catalogQuery.data ?? [],
      can(Permission.MANAGE_OWNERS, { workspaceId }),
    ),
  );
  const others = $derived(otherScopes(otherRoles));

  let saving = $state<{ grantName: string; held: boolean } | null>(null);
  let confirming = $state<string | null>(null);
  let failure = $state<{ grantName: string; message: string } | null>(null);

  /** A refusal after a close has no row to show on. */
  let closed = false;
  onDestroy(() => (closed = true));

  const shownAsHeld = (choice: RoleChoice) =>
    saving?.grantName === choice.grantName ? saving.held : choice.held;

  /** The server takes the project roles of a person with the last workspace role. */
  const leavesWorkspace = (choice: RoleChoice) =>
    choice.held &&
    holder === 'people' &&
    object.kind === 'workspace' &&
    choices.filter(one => one.held).length === 1;

  const change = async (choice: RoleChoice) => {
    const held = !choice.held;
    confirming = null;
    failure = null;
    saving = { grantName: choice.grantName, held };
    const role = options.find(one => one.grantName === choice.grantName);
    const known = role && { roleKey: role.key, roleName: role.name, scopeName };
    const input = { object, role: choice.grantName, actorId, ...(known && { known }) };
    try {
      await (held ? grant : revoke).mutateAsync(input);
      await onChanged();
    } catch (thrown) {
      const error = ScyllaError.from(thrown);
      if (error.reason === 'ACTOR_OUTSIDE_WORKSPACE' && onOutside) onOutside();
      else if (closed) toast.error(error.userMessage());
      else failure = { grantName: choice.grantName, message: error.userMessage() };
    } finally {
      saving = null;
    }
  };

  const toggle = (choice: RoleChoice) => {
    if (confirming === choice.grantName) confirming = null;
    else if (leavesWorkspace(choice)) confirming = choice.grantName;
    else void change(choice);
  };
</script>

<div class="flex min-w-0 flex-col gap-4">
  <section class="flex flex-col gap-2">
    <h3 class="text-sm">{t(rolesIn(scopeName))}</h3>
    <!-- One height in each state: the dialog keeps its size when the roles arrive. -->
    <div class="relative h-96 max-h-[50vh] overflow-y-auto" data-part="role-choices">
      {#if loadFailure}
        <ErrorState
          size="compact"
          {...loadFailure}
          class="min-h-full justify-center"
        />
      {:else if loading}
        <ListSkeleton rows={5} rowClass="h-[5.125rem] w-full rounded-xl sm:h-[4.125rem]" />
      {:else if choices.length === 0}
        <p
          in:enter
          class="flex h-full items-center justify-center text-center text-sm text-muted-foreground"
        >
          {t(membershipMessages.noRole)}
        </p>
      {:else}
        <ul in:enter class="flex flex-col gap-2" aria-busy={saving !== null}>
          {#each choices as choice (choice.grantName)}
            <RoleChoiceRow
              {choice}
              checked={shownAsHeld(choice)}
              busy={saving !== null}
              warning={confirming === choice.grantName ? t(lastRoleWarning(name, scopeName)) : null}
              confirmLabel={t(removeFrom(scopeName))}
              failure={failure?.grantName === choice.grantName ? failure.message : null}
              onToggle={() => toggle(choice)}
              onKeep={() => (confirming = null)}
              onConfirm={() => void change(choice)}
            />
          {/each}
        </ul>
      {/if}
    </div>
  </section>

  {#if others.length > 0}
    <OtherScopes
      title={object.kind === 'workspace'
        ? t(membershipMessages.rolesOnProjects)
        : t(membershipMessages.rolesFromWorkspace)}
      scopes={others}
      {onClose}
    />
  {/if}

  <DialogFooter>
    <Button variant="outline" data-dialog-dismiss onclick={onClose}>{t(membershipMessages.close)}</Button>
  </DialogFooter>
</div>
