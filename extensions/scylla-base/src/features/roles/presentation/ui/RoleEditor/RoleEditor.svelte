<script lang="ts">
  import BotIcon from '@lucide/svelte/icons/bot';
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import UserRoundIcon from '@lucide/svelte/icons/user-round';
  import { createMutation, createQuery, navigateTo } from '@scylla/core-sdk';
  import { accessQueries, platformRef, workspaceRef } from '@base/features/access';
  import { t } from '@scylla/ui/i18n';
  import {
    createFieldErrors,
    FieldMessage,
    FormActions,
    formMessages,
    GatedButton,
    PageFrame,
    PageHeader,
    SegmentedControl,
    StableLabel,
    enter,
    prefersReducedMotion,
  } from '@scylla/ui';
  import {
    Button,
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    Input,
    Label,
  } from '@scylla/ui/primitives';
  import { untrack } from 'svelte';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import UnsavedChanges from '@shared/presentation/ui/UnsavedChanges/UnsavedChanges.svelte';
  import { tellNoChanges } from '@shared/utils/no-changes.ts';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
  import type { RoleEntity, RoleLevel } from '../../../domain/entities/role.entity.ts';
  import { permissionsFor, withoutImplicit } from '../../../domain/structs/catalog.struct.ts';
  import {
    copiedFrom,
    holderHints,
    holderLabels,
    missingPermissions,
    nameTaken,
    permissionLabel,
    removePermission,
    rolesMessages,
    selectedOf,
  } from '../../messages/roles.messages.ts';
  import { copySources } from '../../presenters/role-copy.presenter.ts';
  import { roleName } from '../../role-labels.ts';
  import { roleMutations, roleQueries } from '../../roles.queries.ts';
  import LevelTag from '../components/LevelTag.svelte';
  import OriginTag from '../components/OriginTag.svelte';
  import PermissionTable from '../components/PermissionTable/PermissionTable.svelte';
  import CopyFromRole from './CopyFromRole.svelte';
  import DeleteRoleDialog from './DeleteRoleDialog.svelte';
  import LevelChoice from './LevelChoice.svelte';
  import { createRoleDraft } from './role-draft.state.svelte.ts';
  import SaveRoleDialog from './SaveRoleDialog.svelte';

  interface Props {
    /** Absent: a new role. */
    role?: RoleEntity;
    /** Where the page goes back to. */
    listUrl: string;
    /** The key of the role to copy, for a new role. */
    startKey?: string;
    /** The workspace that owns the role. Absent: the instance. */
    workspaceId?: string;
  }

  let { role, listUrl, startKey, workspaceId }: Props = $props();

  const LEVELS = $derived<readonly RoleLevel[]>(
    workspaceId ? ['workspace', 'project'] : ['platform', 'workspace', 'project'],
  );
  const HOLDER_ICONS = { people: UserRoundIcon, apps: BotIcon };
  const holderOptions = $derived(
    (['people', 'apps'] as const).map(value => ({
      value,
      label: t(holderLabels[value]),
      icon: HOLDER_ICONS[value],
    })),
  );

  const catalogQuery = createQuery(() => roleQueries.catalog());
  const rolesQuery = createQuery(() => roleQueries.list(workspaceId));
  const heldQuery = createQuery(() =>
    accessQueries.held(workspaceId ? workspaceRef(workspaceId) : platformRef),
  );
  const createRole = createMutation(() => roleMutations.create());
  const updateRole = createMutation(() => roleMutations.update());

  const areas = $derived(catalogQuery.data ?? []);
  const catalogFailure = $derived(titledLoadFailureOf(catalogQuery, rolesMessages.permissionsLoadError));

  const rolesFailure = $derived(titledLoadFailureOf(rolesQuery, rolesMessages.loadError));

  const draft = createRoleDraft(untrack(() => role), () => areas);
  let name = $state(untrack(() => role?.name ?? ''));
  let description = $state(untrack(() => role?.description ?? ''));
  let confirmDelete = $state(false);
  let confirmSave = $state(false);
  let nameError = $state(false);
  let details = $state<HTMLElement | null>(null);
  const errors = createFieldErrors(() => ({
    name: name.trim() === '' ? formMessages.required : nameError && nameTaken,
  }));
  const nameMessage = $derived(errors.errorOf('name') ?? (nameError ? t(nameTaken) : undefined));
  let saveError = $state<string | null>(null);

  const editing = $derived(role !== undefined);
  const levelLocked = $derived((role?.holderCount ?? 0) > 0);
  const levelOff = (option: RoleLevel) =>
    levelLocked || (editing && draft.holder === 'apps' && option === 'platform');
  const total = $derived(permissionsFor(areas, draft.level, draft.holder).length);
  const sources = $derived(
    copySources(rolesQuery.data ?? [], {
      role,
      level: draft.level,
      holder: draft.holder,
      levels: LEVELS,
    }),
  );
  const sourceName = $derived(
    draft.source === 'empty'
      ? t(rolesMessages.emptyRole)
      : draft.source
        ? roleName(draft.source)
        : null,
  );
  /** From the click until a refusal: after a success the editor is still on the page that leaves. */
  let pending = $state(false);

  /** A role name is unique for each owner, in any case. */
  const nameUsed = (text: string) =>
    (rolesQuery.data ?? []).some(
      other =>
        !other.builtin &&
        other.key !== role?.key &&
        other.workspaceId === workspaceId &&
        other.name.trim().toLowerCase() === text.trim().toLowerCase(),
    );

  /** What the server refused: the permissions that the caller does not hold. */
  const notHeldIds = $derived(
    heldQuery.data
      ? [...draft.selected].filter(id => {
          const permission = areas
            .flatMap(area => area.permissions)
            .find(one => one.id === id);
          return permission && !permission.implicit && !heldQuery.data?.has(id);
        })
      : [],
  );

  // The server adds the implicit permissions, but the table must show them from the start.
  $effect(() => {
    if (areas.length > 0) untrack(draft.fit);
  });

  /** The implicit permissions come by themselves: they are no change. */
  const chosen = $derived(
    JSON.stringify([
      draft.level,
      draft.holder,
      [...(areas.length > 0 ? withoutImplicit(draft.selected, areas) : draft.selected)].sort(),
    ]),
  );
  /** A new role: what the editor opened with. */
  let openedWith = $state(untrack(() => chosen));
  let saved = $state(false);

  // A link with `from` starts from a copy of that role.
  let linkCopied = false;
  $effect(() => {
    const source = (rolesQuery.data ?? []).find(other => other.key === startKey);
    if (!source || areas.length === 0 || linkCopied || editing) return;
    linkCopied = true;
    untrack(() => {
      draft.copy(source);
      openedWith = chosen;
    });
  });

  /** After a save or a delete: nothing is left to lose. */
  const toList = () => {
    saved = true;
    navigateTo(listUrl);
  };

  const onFailed = (thrown: unknown) => {
    const error = ScyllaError.from(thrown);
    if (error.reason === 'ROLE_NAME_IN_USE') {
      nameError = true;
      errors.check(details);
    } else if (error.reason === 'ESCALATION' && notHeldIds.length > 0) {
      saveError = t(missingPermissions(notHeldIds.map(id => permissionLabel(id, areas)).join(', ')));
    } else {
      saveError = error.userMessage();
    }
  };

  /** The list reloads first and can unmount the page: a callback of `mutate` would not run. */
  const send = async () => {
    if (pending) return;
    pending = true;
    saveError = null;
    confirmSave = false;
    const permissions = [...draft.selected];
    const { level, holder } = draft;
    try {
      if (role) {
        await updateRole.mutateAsync({
          id: role.key,
          name,
          description,
          permissions,
          ...(level === role.level ? {} : { level }),
        });
      } else {
        const owner = workspaceId ? { workspaceId } : {};
        await createRole.mutateAsync({ name, description, level, holder, permissions, ...owner });
      }
      toList();
    } catch (thrown) {
      pending = false;
      onFailed(thrown);
    }
  };

  /** An edit with nothing changed has nothing to save. The implicit permissions do not count. */
  const edited = $derived.by(() => {
    if (!role) return true;
    if (areas.length === 0) return false;
    const before = withoutImplicit(new Set(role.permissions), areas);
    const after = withoutImplicit(draft.selected, areas);
    return (
      name !== role.name ||
      description !== role.description ||
      draft.level !== role.level ||
      draft.holder !== role.holder ||
      before.size !== after.size ||
      [...before].some(id => !after.has(id))
    );
  });

  const dirty = $derived(
    !saved &&
      (role
        ? areas.length > 0 && edited
        : name !== '' || description !== '' || chosen !== openedWith),
  );

  const changed = $derived(
    role !== undefined &&
      (role.permissions.length !== draft.selected.size ||
        role.permissions.some(id => !draft.selected.has(id))),
  );

  /** A change is live at once for each holder: the dialog shows it before the save. */
  const save = () => {
    if (pending || !errors.check(details)) return;
    if (!edited) tellNoChanges();
    else if (role && role.holderCount > 0 && changed) confirmSave = true;
    else void send();
  };

  /** The button is at the end of the page, the refusal at the top of the permissions. */
  const comeIntoView = (node: HTMLElement) =>
    node.scrollIntoView({
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
      block: 'center',
    });

  const dropNotHeld = () => {
    draft.change(new Set([...draft.selected].filter(id => !notHeldIds.includes(id))));
    saveError = null;
  };
</script>

{#snippet badges()}
  {#if role}
    <LevelTag level={role.level} />
    <OriginTag builtin={role.builtin} />
  {/if}
{/snippet}

{#snippet menu()}
  {#if role}
    <DropdownMenu>
      <DropdownMenuTrigger class={buttonVariants({ variant: 'outline', size: 'icon' })}>
        <EllipsisIcon class="size-4" aria-hidden="true" />
        <span class="sr-only">{t(rolesMessages.roleActions(roleName(role)))}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-48">
        <DropdownMenuItem variant="destructive" onSelect={() => (confirmDelete = true)}>
          <TrashIcon class="size-4" aria-hidden="true" />
          {t(rolesMessages.deleteRole)}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  {/if}
{/snippet}

<PageFrame>
  <PageHeader
    title={role ? roleName(role) : t(rolesMessages.newRole)}
    description={t(rolesMessages.newRoleHint)}
    {badges}
    pinned={menu}
  />

  <!-- A field that takes the focus stops above the sticky row of buttons. -->
  <div
    class="grid grid-cols-1 items-start gap-6 [&_:where(input,textarea,button,[tabindex])]:scroll-mb-[calc(var(--form-actions-height,5rem)-var(--shell-bottom-inset,0px)+0.5rem)] lg:grid-cols-[320px_minmax(0,1fr)]"
    in:enter
  >
    <section
      bind:this={details}
      class="flex min-w-0 flex-col gap-5 rounded-2xl border bg-card p-5"
      data-tour="role-details"
    >
        <h2 class="text-xl">{t(rolesMessages.details)}</h2>

        <div class="flex flex-col gap-2">
          <Label for="role-name">{t(rolesMessages.name)}</Label>
          <Input
            id="role-name"
            value={name}
            maxlength={100}
            placeholder={t(rolesMessages.namePlaceholder)}
            aria-invalid={nameMessage ? true : undefined}
            aria-describedby={nameMessage ? 'role-name-error' : undefined}
            oninput={event => {
              name = event.currentTarget.value;
              nameError = false;
            }}
            onblur={() => (nameError = nameUsed(name))}
          />
          <FieldMessage id="role-name-error" message={nameMessage} />
        </div>

        <div class="flex flex-col gap-2">
          <Label for="role-description">{t(rolesMessages.description)}</Label>
          <Input
            id="role-description"
            value={description}
            maxlength={500}
            placeholder={t(rolesMessages.descriptionPlaceholder)}
            oninput={event => (description = event.currentTarget.value)}
          />
        </div>

        <LevelChoice
          levels={LEVELS}
          value={draft.level}
          locked={levelLocked}
          isOff={levelOff}
          onChoose={draft.chooseLevel}
        />

        <fieldset class="flex flex-col gap-2" disabled={editing || draft.level === 'platform'}>
          <legend class="mb-2 text-sm font-medium">{t(rolesMessages.whoCanHold)}</legend>
          <SegmentedControl
            value={draft.holder}
            options={holderOptions}
            onChange={draft.chooseHolder}
            aria-label={t(rolesMessages.whoCanHold)}
            fill
          />
          <p class="text-xs text-muted-foreground">{t(holderHints[draft.holder])}</p>
        </fieldset>
    </section>

    <!-- `clip`, not `hidden`: a box that scrolls would keep the space over the buttons for itself. -->
    <section class="min-w-0 overflow-clip rounded-2xl border bg-card" data-tour="role-permissions">
      {#if saveError}
        <div
          class="m-5 flex flex-col gap-2 rounded-xl border border-destructive p-4"
          role="alert"
          {@attach comeIntoView}
        >
          <p class="font-medium">{t(rolesMessages.notSaved)}</p>
          <p class="text-sm text-muted-foreground">{saveError}</p>
          {#if notHeldIds.length > 0}
            <Button class="w-fit" variant="outline" onclick={dropNotHeld}>
              {t(removePermission(notHeldIds.map(id => permissionLabel(id, areas)).join(', ')))}
            </Button>
          {/if}
        </div>
      {/if}
      <div class="flex flex-wrap items-center gap-3 px-5 pt-5 pb-3.5">
        <div class="min-w-0 flex-1 basis-32">
          <h2 class="text-xl">{t(rolesMessages.permissions)}</h2>
          <!-- The line keeps its height while there is no count. -->
          <p class="mt-1 min-h-4 text-xs text-muted-foreground tabular-nums">
            {#if catalogQuery.data}
              {t(selectedOf(draft.selected.size, total))}
            {/if}
            {#if sourceName}
              · {t(copiedFrom(sourceName))} ·
              <button
                type="button"
                class="font-medium text-primary hover:underline"
                onclick={draft.undo}
              >
                {t(rolesMessages.undo)}
              </button>
            {/if}
          </p>
        </div>
        <CopyFromRole
          roles={sources}
          loading={rolesQuery.isPending && rolesQuery.fetchStatus !== 'idle'}
          failure={rolesFailure}
          current={draft.source}
          onPick={draft.copy}
        />
      </div>
      <PermissionTable
        areas={catalogQuery.data}
        failure={catalogFailure}
        level={draft.level}
        holder={draft.holder}
        selected={draft.selected}
        held={heldQuery.data}
        onChange={draft.change}
      />
    </section>
  </div>

  <FormActions sticky>
    <Button variant="outline" onclick={() => navigateTo(listUrl)}>
      {t(rolesMessages.cancel)}
    </Button>
    <span class="contents" data-tour="role-submit">
      <!-- With no catalog, the editor does not show the permissions that it would save. -->
      <GatedButton
        allowed={!!catalogQuery.data}
        deniedReason={t(catalogFailure ? rolesMessages.permissionsLoadError : rolesMessages.loading)}
        {pending}
        onclick={save}
      >
        <StableLabel
          text={t(editing ? rolesMessages.saveRole : rolesMessages.createRole)}
          busy={pending}
        />
      </GatedButton>
    </span>
  </FormActions>
</PageFrame>

<UnsavedChanges {dirty} />

{#if role}
  <DeleteRoleDialog
    {role}
    {workspaceId}
    open={confirmDelete}
    onOpenChange={open => (confirmDelete = open)}
    onDeleted={toList}
  />
  <SaveRoleDialog
    {role}
    next={draft.selected}
    {areas}
    open={confirmSave}
    pending={pending}
    onOpenChange={open => (confirmSave = open)}
    onConfirm={() => void send()}
  />
{/if}
