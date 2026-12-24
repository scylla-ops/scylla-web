<script lang="ts">
  import { untrack } from 'svelte';
  import { i18n, type MessageDescriptor } from '@lingui/core';
  import XIcon from '@lucide/svelte/icons/x';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    accessMutations,
    accessQueries,
    projectRef,
    workspaceRef,
  } from '@base/features/access';
  import { invitationMutations } from '@base/features/invitation';
  import { projectQueries } from '@base/features/project';
  import {
    missingPermissionIds,
    roleQueries,
    roleName,
    type RoleEntity,
  } from '@base/features/roles';
  import type { UserSummary } from '@base/features/user';
  import {
    createFieldErrors,
    enter,
    ErrorState,
    exit,
    FieldMessage,
    GatedButton,
    IconButton,
    ListSkeleton,
    MORPH_BOX_CLASS,
    morphHeight,
    ScyllaDialog,
    SearchSelect,
    StableLabel,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    Button,
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    DialogFooter,
    Label,
  } from '@scylla/ui/primitives';
  import { afterPress, matchesSearch, toast } from '@scylla/ui/utils';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { checkEmail } from '@shared/utils/account-validation.ts';
  import { Identity, userName } from '@shared/presentation/ui';
  import { byGrantName, summaryLines } from '../../../presenters/add-members.presenter.ts';
  import {
    addCount,
    membersAdded,
    addTitle,
    inviteEmail,
    membershipMessages,
    morePeople,
  } from '../../../messages/membership.messages.ts';
  import { OWNER_KEY } from '../../../presenters/member-rows.presenter.ts';
  import RolePicker from '../RolePicker/RolePicker.svelte';

  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    workspaceId: string;
    workspaceName: string;
    /** The people of the directory that are not in the workspace yet. */
    candidates: readonly UserSummary[];
    /** Whether the caller can read the directory. Without it, only an email adds someone. */
    canBrowse: boolean;
    /** The members did not load: the dialog suggests no one, and an email still adds someone. */
    membersFailed?: boolean;
    onAdded: () => void;
  }

  let {
    open,
    onOpenChange,
    workspaceId,
    workspaceName,
    candidates,
    canBrowse,
    membersFailed = false,
    onAdded,
  }: Props = $props();

  const uid = $props.id();
  /** A long directory stays quick to open: the text narrows the rest. */
  const MAX_SUGGESTIONS = 50;
  const INVITE_PREFIX = 'invite:';
  /** An action that looks as a line of text: a target of 24 px, and the text keeps its place. */
  const TEXT_ACTION_CLASS = '-my-1 w-fit px-0';

  type Chip = { user: UserSummary } | { email: string };
  interface ProjectRow {
    projectId: string;
    role: string;
  }

  const rolesQuery = createQuery(() => roleQueries.list(workspaceId, { enabled: open }));
  const catalogQuery = createQuery(() => ({ ...roleQueries.catalog(), enabled: open }));
  const projectsQuery = createQuery(() => ({
    ...projectQueries.lookup(workspaceId),
    enabled: open,
  }));
  const heldQuery = createQuery(() =>
    accessQueries.held(workspaceRef(workspaceId), { enabled: open }),
  );
  const grant = createMutation(() => accessMutations.grant());
  const invite = createMutation(() => invitationMutations.create());

  /** The parts under the people need the roles and the catalog: one error for the two. */
  const rolesFailures = $derived(
    [rolesQuery, catalogQuery].flatMap(
      query => titledLoadFailureOf(query, membershipMessages.rolesLoadFailed) ?? [],
    ),
  );
  /** "Try again" reads again each of the two that failed: one click is enough. */
  const rolesFailure = $derived(
    rolesFailures.length === 0
      ? undefined
      : {
          ...rolesFailures[0],
          retrying: rolesFailures.some(failure => failure.retrying),
          onRetry: () => rolesFailures.forEach(failure => failure.onRetry()),
        },
  );
  const projectsFailure = $derived(
    titledLoadFailureOf(projectsQuery, membershipMessages.projectsLoadError),
  );
  const areas = $derived(catalogQuery.data ?? []);
  /** With no catalog, the permissions that each person has look absent: nothing locks yet. */
  const held = $derived(catalogQuery.data ? heldQuery.data : undefined);
  const people = $derived((rolesQuery.data ?? []).filter(role => role.holder === 'people'));
  const workspaceOptions = $derived(people.filter(role => role.level === 'workspace'));
  const projectOptions = $derived(people.filter(role => role.level === 'project'));
  const projects = $derived(projectsQuery.data?.items ?? []);
  const projectChoices = $derived(
    projects.map(project => ({ value: project.id, label: project.name })),
  );

  let chips = $state<Chip[]>([]);
  let text = $state('');
  let workspaceRoles = $state<string[]>(['member']);
  let projectRows = $state<ProjectRow[]>([]);
  let pending = $state(false);
  let showAll = $state(false);

  const peopleListId = `${uid}-people`;
  const peopleHintId = `${uid}-people-hint`;
  const peopleErrorId = `${uid}-people-error`;
  let peopleAnchor = $state<HTMLElement | null>(null);
  let peopleOpen = $state(false);
  /** Empty after each pick: the field adds a chip, it does not hold a value. */
  let pickedPerson = $state('');

  const chosen = $derived(new Set(chips.map(chip => ('user' in chip ? chip.user.id : chip.email))));
  const matches = $derived(
    candidates
      .filter(user => !chosen.has(user.id))
      .filter(user => matchesSearch(text, [userName(user), user.username, user.email])),
  );
  const suggestions = $derived(matches.slice(0, MAX_SUGGESTIONS));
  const hiddenMatches = $derived(matches.length - suggestions.length);
  const typed = $derived(text.trim().replace(/[,;]$/, ''));
  /** An empty text matches no one: a user can have an empty username. */
  const findKnown = (value: string) =>
    value ? candidates.find(user => user.email === value || user.username === value) : undefined;
  const typedKnown = $derived(findKnown(typed));
  /** A valid email typed and not yet a chip: it counts at once. */
  const typedEmail = $derived(
    typed && !typedKnown && !checkEmail(typed) && !chosen.has(typed) ? typed : undefined,
  );
  const showSuggestions = $derived(
    peopleOpen && (suggestions.length > 0 || typedEmail !== undefined),
  );
  const pendingCount = $derived(chips.length + (typedEmail || typedKnown ? 1 : 0));
  let typeError = $state<MessageDescriptor | undefined>();
  const hasEmails = $derived(typedEmail !== undefined || chips.some(chip => 'email' in chip));

  /** An invitation carries one built-in role of the workspace, and not the role owner. */
  const inviteRole = $derived(
    workspaceRoles.find(
      role =>
        role !== OWNER_KEY && workspaceOptions.some(o => o.grantName === role && o.builtin),
    ),
  );
  /** An invitation needs the roles of the server: before they come, no role is wrong. */
  const waitsForRoles = $derived(hasEmails && rolesQuery.isPending);
  /** The server refuses a role with a permission that the caller does not hold. */
  const isLocked = (level: RoleEntity['level'], name: string): boolean => {
    const role = byGrantName(people, level, name);
    return role !== undefined && held !== undefined
      ? missingPermissionIds(role, held, areas).length > 0
      : false;
  };

  // The first role that the caller can give, when it cannot give the usual one.
  $effect(() => {
    if (!held || workspaceOptions.length === 0) return;
    if (workspaceRoles.length === 1 && isLocked('workspace', workspaceRoles[0] ?? '')) {
      workspaceRoles = [
        workspaceOptions.find(role => !isLocked('workspace', role.grantName))?.grantName ?? '',
      ];
    }
  });

  /** A role that the caller cannot give is a missing right: it turns the button off. */
  const cannotGive = $derived(
    workspaceRoles.some(role => isLocked('workspace', role)) ||
      projectRows.some(row => isLocked('project', row.role)) ||
      (workspaceOptions.length > 0 &&
        workspaceOptions.every(role => isLocked('workspace', role.grantName))),
  );

  let content = $state<HTMLElement | null>(null);
  const errors = createFieldErrors(() => {
    const wrong: Partial<Record<string, MessageDescriptor | false>> = {
      people: typeError ?? (pendingCount === 0 && membershipMessages.needsPerson),
    };
    workspaceRoles.forEach((role, index) => {
      wrong[`role-${index}`] = !role && membershipMessages.needsRole;
    });
    if (hasEmails && !waitsForRoles && !inviteRole && workspaceRoles[0]) {
      wrong['role-0'] = membershipMessages.inviteNeedsRole;
    }
    projectRows.forEach((row, index) => {
      wrong[`project-${index}`] = !row.projectId && membershipMessages.needsProject;
      wrong[`project-role-${index}`] = !row.role && membershipMessages.needsRole;
    });
    return wrong;
  });
  const peopleError = $derived(typeError ? t(typeError) : errors.errorOf('people'));
  const errorIdOf = (field: string) => (errors.errorOf(field) ? `${uid}-${field}-error` : undefined);

  /** A list with each chosen role one time, at its own level. */
  const chosenRoles = $derived([
    ...workspaceOptions.filter(role => workspaceRoles.includes(role.grantName)),
    ...projectOptions.filter(role => projectRows.some(row => row.role === role.grantName)),
  ]);

  const summary = $derived(
    summaryLines({
      roles: people,
      workspaceRoles,
      projectRows: projectRows.map(row => ({
        role: row.role,
        projectName: projects.find(project => project.id === row.projectId)?.name ?? '',
      })),
      workspaceName,
    }),
  );

  const addChip = (chip: Chip) => {
    chips = [...chips, chip];
    text = '';
    peopleOpen = false;
  };

  /** One chip per valid piece of the text. An invalid piece stays in the field, with its reason. */
  const addFromText = (raw: string = text) => {
    typeError = undefined;
    const pieces = raw.split(/[\s,;]+/).filter(Boolean);
    const rest: string[] = [];
    for (const value of pieces) {
      const known = findKnown(value);
      const taken = chips.some(chip => ('user' in chip ? chip.user.id === known?.id : chip.email === value));
      if (known) {
        if (!taken) chips = [...chips, { user: known }];
      } else if (!checkEmail(value)) {
        if (!taken) chips = [...chips, { email: value }];
      } else {
        rest.push(value);
        typeError = checkEmail(value);
      }
    }
    text = rest.join(' ');
    peopleOpen = false;
  };

  const pickPerson = (id: string) => {
    const user = candidates.find(one => one.id === id);
    if (user) addChip({ user });
    else if (id.startsWith(INVITE_PREFIX)) addChip({ email: id.slice(INVITE_PREFIX.length) });
    pickedPerson = '';
  };

  // Enter on an open list picks the highlighted row: bits-ui does it.
  const onKeydown = (event: KeyboardEvent) => {
    const complete = typedEmail !== undefined || typedKnown !== undefined;
    if (event.key === ',' || event.key === ' ' || event.key === ';') {
      if (!typed) return event.preventDefault();
      event.preventDefault();
      addFromText();
    } else if (event.key === 'Enter' && (complete || !showSuggestions)) {
      event.preventDefault();
      addFromText();
    } else if (event.key === 'Tab' && typed) {
      // Tab keeps its move of the focus: the text becomes chips first.
      addFromText();
    }
  };
  const onPaste = (event: ClipboardEvent) => {
    const pasted = event.clipboardData?.getData('text') ?? '';
    if (!/[\s,;]/.test(pasted.trim())) return;
    event.preventDefault();
    addFromText(`${text} ${pasted}`);
  };
  // A press on a button blurs the field: the chip waits for the click, so the buttons stay still.
  const onBlur = () => {
    if (typed) afterPress(() => open && typed && addFromText());
  };

  const reset = () => {
    chips = [];
    text = '';
    typeError = undefined;
    errors.reset();
    workspaceRoles = ['member'];
    projectRows = [];
    showAll = false;
  };

  // A close of any kind (Cancel, Close, Escape, a click outside) drops the draft: it opens clean.
  // The reset runs at the open, so the content stays still while the dialog fades out.
  $effect(() => {
    if (open) untrack(reset);
  });

  /** The workspace roles first: a person needs one before a role on a project. */
  const submit = async () => {
    if (pending) return;
    addFromText();
    if (!errors.check(content) || waitsForRoles) return;
    pending = true;
    const workspace = workspaceRef(workspaceId);
    try {
      for (const chip of chips) {
        if ('email' in chip) {
          await invite.mutateAsync({ workspaceId, email: chip.email, role: inviteRole ?? '' });
          continue;
        }
        const actorId = chip.user.id;
        for (const role of workspaceRoles) {
          await grant.mutateAsync({ object: workspace, role, actorId });
        }
        for (const row of projectRows) {
          await grant.mutateAsync({ object: projectRef(row.projectId), role: row.role, actorId });
        }
      }
      const added = chips.filter(chip => 'user' in chip).length;
      if (added > 0) toast.success(i18n._(membersAdded(added)));
      reset();
      onAdded();
      onOpenChange(false);
    } catch {
      // The global mutation handler toasts the error. The dialog stays open.
    } finally {
      pending = false;
    }
  };
</script>

<ScyllaDialog
  {open}
  {onOpenChange}
  title={t(addTitle(workspaceName))}
  description={t(membershipMessages.addMembersHint)}
>
  <div bind:this={content} class="flex flex-col gap-5">
    <div class="flex flex-col gap-2">
      <Label for="add-members-people">{t(membershipMessages.people)}</Label>
      <Combobox
        type="single"
        allowDeselect={false}
        bind:value={pickedPerson}
        onValueChange={pickPerson}
        bind:open={() => showSuggestions, next => (peopleOpen = next)}
      >
        <!-- The box shows the focus ring of the field, and the field leaves it its room (`scroll-m-3`). -->
        <div
          bind:this={peopleAnchor}
          class="flex flex-wrap items-center gap-2 rounded-md border p-2 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:focus-within:border-destructive has-aria-invalid:focus-within:ring-destructive/20 dark:has-aria-invalid:focus-within:ring-destructive/40"
        >
          {#each chips as chip, index (index)}
            {@const remove = () => (chips = chips.filter((_, i) => i !== index))}
            {#if 'user' in chip}
              <Identity format="chip" profile={chip.user} onRemove={remove} />
            {:else}
              <span
                class="flex max-w-full items-center gap-1.5 rounded-full border bg-card py-[3px] pr-1.5 pl-2 text-xs font-medium"
              >
                <span class="min-w-0 truncate" data-hint={chip.email}>{chip.email}</span>
                <IconButton
                  icon={XIcon}
                  tooltip={t(membershipMessages.removeChip)}
                  onclick={remove}
                  class="-mx-1.5 -my-1 size-6"
                  iconClass="size-3"
                />
              </span>
            {/if}
          {/each}
          <ComboboxInput
            id="add-members-people"
            class="h-7 w-auto min-w-40 flex-1 scroll-m-3 rounded-none border-0 p-0 shadow-none focus-visible:ring-0"
            placeholder={t(membershipMessages.addPeoplePlaceholder)}
            value={text}
            aria-haspopup="listbox"
            aria-controls={showSuggestions ? peopleListId : undefined}
            aria-invalid={peopleError ? true : undefined}
            aria-describedby={peopleError ? `${peopleErrorId} ${peopleHintId}` : peopleHintId}
            onclick={() => (peopleOpen = true)}
            oninput={event => {
              text = event.currentTarget.value;
              typeError = undefined;
              peopleOpen = true;
            }}
            onkeydown={onKeydown}
            onpaste={onPaste}
            onblur={onBlur}
          />
        </div>
        <ComboboxContent
          id={peopleListId}
          customAnchor={peopleAnchor}
          class="w-(--bits-combobox-anchor-width)"
        >
          {#each suggestions as user (user.id)}
            <ComboboxItem value={user.id} label={userName(user)}>
              <span class="flex min-w-0 items-center gap-2">
                <Identity format="cell" profile={user} />
                {#if user.email}
                  <span class="min-w-0 truncate text-xs text-muted-foreground">{user.email}</span>
                {/if}
              </span>
            </ComboboxItem>
          {/each}
          {#if typedEmail !== undefined}
            <ComboboxItem value={`${INVITE_PREFIX}${typedEmail}`} label={t(inviteEmail(typedEmail))}>
              {t(inviteEmail(typedEmail))}
            </ComboboxItem>
          {/if}
          {#if hiddenMatches > 0}
            <p class="px-2 py-1.5 text-xs text-muted-foreground">{t(morePeople(hiddenMatches))}</p>
          {/if}
        </ComboboxContent>
      </Combobox>
      <FieldMessage id={peopleErrorId} message={peopleError} />
      <p id={peopleHintId} class="text-xs text-muted-foreground">
        {#if canBrowse && membersFailed}{t(membershipMessages.membersLoadError)}.{/if}
        {canBrowse ? t(membershipMessages.addPeopleHint) : t(membershipMessages.emailOnlyHint)}
      </p>
    </div>

    <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#if rolesFailure}
        <div out:exit><ErrorState size="compact" {...rolesFailure} /></div>
      {:else}
        <div class="flex flex-col gap-5" in:enter out:exit>
          <div class="flex flex-col gap-2">
            <Label>{t(membershipMessages.workspaceRole)}</Label>
            {#each workspaceRoles as role, index (index)}
              <div class="flex items-center gap-2">
                <RolePicker
                  roles={workspaceOptions}
                  value={role}
                  {held}
                  {areas}
                  loading={rolesQuery.isLoading}
                  label={t(membershipMessages.workspaceRole)}
                  errorId={errorIdOf(`role-${index}`)}
                  onChange={next => (workspaceRoles = workspaceRoles.map((r, i) => (i === index ? next : r)))}
                />
                {#if workspaceRoles.length > 1}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t(membershipMessages.removeRow)}
                    onclick={() => (workspaceRoles = workspaceRoles.filter((_, i) => i !== index))}
                  >
                    <XIcon class="size-4" />
                  </Button>
                {/if}
              </div>
              <FieldMessage
                id="{uid}-role-{index}-error"
                message={errors.errorOf(`role-${index}`)}
              />
            {/each}
            <Button
              type="button"
              variant="link"
              size="xs"
              class={TEXT_ACTION_CLASS}
              onclick={() => (workspaceRoles = [...workspaceRoles, ''])}
            >
              {t(membershipMessages.addWorkspaceRole)}
            </Button>
            {#if hasEmails && workspaceRoles.includes(OWNER_KEY)}
              <p class="text-xs text-muted-foreground">{t(membershipMessages.ownerNotInvited)}</p>
            {/if}
          </div>

          <div class="flex flex-col gap-2">
            <Label>
              {t(membershipMessages.projectRoles)}
              <span class="ml-1 text-xs font-normal text-muted-foreground">
                {t(membershipMessages.optional)}
              </span>
            </Label>
            <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
              {#if projectsFailure && projectRows.length > 0}
                <div out:exit data-invalid="true">
                  <ErrorState size="compact" {...projectsFailure}>
                    <Button variant="ghost" size="sm" onclick={() => (projectRows = [])}>
                      {t(membershipMessages.withoutProjectRole)}
                    </Button>
                  </ErrorState>
                </div>
              {:else}
                <div class="flex flex-col gap-2" in:enter out:exit>
                  {#each projectRows as row, index (index)}
                    <div class="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                      <SearchSelect
                        options={projectChoices}
                        value={row.projectId}
                        onValueChange={next =>
                          (projectRows = projectRows.map((r, i) => (i === index ? { ...r, projectId: next } : r)))}
                        loading={projectsQuery.isLoading}
                        placeholder={t(membershipMessages.chooseProject)}
                        aria-label={t(membershipMessages.project)}
                        aria-invalid={!!errors.errorOf(`project-${index}`)}
                        aria-describedby={errorIdOf(`project-${index}`)}
                      />
                      <RolePicker
                        roles={projectOptions}
                        value={row.role}
                        {held}
                        {areas}
                        loading={rolesQuery.isLoading}
                        label={t(membershipMessages.projectRoles)}
                        errorId={errorIdOf(`project-role-${index}`)}
                        onChange={next =>
                          (projectRows = projectRows.map((r, i) => (i === index ? { ...r, role: next } : r)))}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t(membershipMessages.removeRow)}
                        onclick={() => (projectRows = projectRows.filter((_, i) => i !== index))}
                      >
                        <XIcon class="size-4" />
                      </Button>
                      <!-- Each message is in the column of its field. -->
                      <div class="col-start-1 empty:hidden">
                        <FieldMessage
                          id="{uid}-project-{index}-error"
                          message={errors.errorOf(`project-${index}`)}
                        />
                      </div>
                      <div class="col-start-2 empty:hidden">
                        <FieldMessage
                          id="{uid}-project-role-{index}-error"
                          message={errors.errorOf(`project-role-${index}`)}
                        />
                      </div>
                    </div>
                  {/each}
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    class={TEXT_ACTION_CLASS}
                    onclick={() => (projectRows = [...projectRows, { projectId: '', role: '' }])}
                  >
                    {t(membershipMessages.addProjectRole)}
                  </Button>
                </div>
              {/if}
            </div>
            {#if hasEmails}
              <p class="text-xs text-muted-foreground">{t(membershipMessages.inviteHint)}</p>
            {/if}
          </div>

          <div class="rounded-md bg-muted p-3 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-medium">{t(membershipMessages.whatTheyGet)}</span>
              <Button
                type="button"
                variant="link"
                size="xs"
                class={TEXT_ACTION_CLASS}
                onclick={() => (showAll = !showAll)}
              >
                {t(membershipMessages.seeAllPermissions)}
              </Button>
            </div>
            <!-- The room of the text at the opening, in French: the dialog keeps its size when the roles
              arrive. A longer text shows whole, and the dialog grows. -->
            <div class="mt-1 min-h-12 text-muted-foreground sm:min-h-8" data-part="roles-summary">
              {#if rolesQuery.isLoading || catalogQuery.isLoading}
                <ListSkeleton rows={1} rowClass="my-0.5 h-3 w-2/3" />
              {:else}
                <p in:enter>{summary.join(' ')}</p>
              {/if}
            </div>
            {#if showAll}
              <ul class="mt-2 flex flex-col gap-1 text-muted-foreground">
                {#each chosenRoles as role (role.key)}
                  <li>
                    <span class="font-medium text-foreground">{roleName(role)}:</span>
                    {role.permissions.join(', ')}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <DialogFooter>
      <Button variant="outline" data-dialog-dismiss onclick={() => onOpenChange(false)}>
        {t(membershipMessages.cancel)}
      </Button>
      <span class="contents" data-tour="members-submit">
        <GatedButton
          allowed={!rolesFailure && !cannotGive}
          deniedReason={t(
            rolesFailure ? membershipMessages.rolesLoadFailed : membershipMessages.cannotGiveRole,
          )}
          pending={pending || waitsForRoles}
          onclick={() => void submit()}
        >
          <StableLabel text={t(addCount(pendingCount))} busy={pending || waitsForRoles} />
        </GatedButton>
      </span>
    </DialogFooter>
  </div>
</ScyllaDialog>
