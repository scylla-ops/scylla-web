<script lang="ts">
  import { createQuery, navigateTo } from '@scylla/core-sdk';
  import { enter } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Identity, identityKindOf } from '@shared/presentation/ui';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import { andMore, holderLabels, holdersTotal, rolesMessages } from '../../messages/roles.messages.ts';
  import { permissionCount } from '../../role-labels.ts';
  import { holderProfile } from '../../presenters/holder-card.presenter.ts';
  import { canSeePeople, roleQueries, sessionUserId } from '../../roles.queries.ts';
  import LevelTag from '../components/LevelTag.svelte';
  import PermissionTable from '../components/PermissionTable/PermissionTable.svelte';

  interface Props {
    role: RoleEntity;
    listUrl: string;
    workspaceId?: string;
    canSeeHolders?: boolean;
  }

  let { role, listUrl, workspaceId, canSeeHolders = false }: Props = $props();

  /** The page of the people: the members of a workspace, or the users of the instance. */
  const peopleUrl = $derived(listUrl.replace(/\/roles$/, workspaceId ? '/members' : '/users'));
  const peopleShown = $derived(canSeePeople(workspaceId));

  const holdersQuery = createQuery(() =>
    roleQueries.holders(role.key, workspaceId, { enabled: canSeeHolders }),
  );
  const shown = $derived((holdersQuery.data?.holders ?? []).slice(0, 5));
  /** The reader: its own row shows the avatar of the reader. */
  const selfId = sessionUserId();
  const more = $derived((holdersQuery.data?.total ?? 0) - shown.length);

  const catalogQuery = createQuery(() => roleQueries.catalog());
  const areas = $derived(catalogQuery.data);
  const failure = $derived(titledLoadFailureOf(catalogQuery, rolesMessages.permissionsLoadError));
  const selected = $derived(new Set(role.permissions));

  const offeredIn = $derived(
    role.level === 'platform'
      ? t(rolesMessages.theInstance)
      : role.workspaceId
        ? t(rolesMessages.thisWorkspace)
        : t(rolesMessages.everyWorkspace),
  );
</script>

<div in:enter>
  <!-- The parts start with the page: only this box fades in, one time. -->
  {#key role.key}
    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section class="overflow-hidden rounded-2xl border bg-card">
        <div class="p-5">
          <h2>{t(rolesMessages.permissions)}</h2>
          <p class="mt-1 text-xs text-muted-foreground">
            {#if areas}{`${permissionCount(role, areas)} · `}{/if}{t(rolesMessages.readOnlyHint)}
          </p>
        </div>
        <PermissionTable {areas} {failure} level={role.level} holder={role.holder} {selected} />
      </section>

      <aside class="rounded-2xl border bg-card">
        <h2 class="border-b p-5">{t(rolesMessages.about)}</h2>
        <dl class="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 p-5 text-sm">
          <dt class="text-xs text-muted-foreground">{t(rolesMessages.level)}</dt>
          <dd><LevelTag level={role.level} /></dd>
          <dt class="text-xs text-muted-foreground">{t(rolesMessages.holdersLabel)}</dt>
          <dd>{t(holderLabels[role.holder])}</dd>
          <dt class="text-xs text-muted-foreground">{t(rolesMessages.origin)}</dt>
          <dd>{role.builtin ? t(rolesMessages.builtIn) : t(rolesMessages.custom)}</dd>
          <dt class="text-xs text-muted-foreground">{t(rolesMessages.key)}</dt>
          <dd class="truncate font-mono text-xs">{role.key}</dd>
          <dt class="text-xs text-muted-foreground">{t(rolesMessages.offeredIn)}</dt>
          <dd>{offeredIn}</dd>
        </dl>
        {#if canSeeHolders && holdersQuery.data}
          <div class="border-t p-5">
            <h3 class="text-sm">{t(holdersTotal(holdersQuery.data.total))}</h3>
            <ul class="mt-3 flex flex-col gap-2">
              {#each shown as holder (`${holder.actorId}-${holder.scopeId}`)}
                <li class="flex items-center justify-between gap-2">
                  <Identity
                    format="cell"
                    profile={holderProfile(holder)}
                    kind={identityKindOf(holder)}
                    self={holder.actorId === selfId}
                  />
                  {#if holder.scopeKind === 'project'}
                    <span class="truncate text-xs text-muted-foreground">{holder.scopeName}</span>
                  {/if}
                </li>
              {/each}
            </ul>
            {#if more > 0}
              <p class="mt-2 text-xs text-muted-foreground">{t(andMore(more))}</p>
            {/if}
            {#if peopleShown}
              <button
                type="button"
                class="mt-2 text-xs font-medium text-primary hover:underline"
                onclick={() => navigateTo(peopleUrl)}
              >
                {t(rolesMessages.seeMembers)}
              </button>
            {/if}
          </div>
        {/if}
      </aside>
    </div>
  {/key}
</div>
