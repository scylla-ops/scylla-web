<script lang="ts">
  import FolderIcon from '@lucide/svelte/icons/folder';
  import { createQuery } from '@scylla/core-sdk';
  import {
    createFieldErrors,
    enter,
    ErrorState,
    exit,
    FieldMessage,
    fold,
    formMessages,
    IconField,
    ListSkeleton,
    MORPH_BOX_CLASS,
    morphHeight,
    SearchField,
    unfold,
    type IconChoice,
  } from '@scylla/ui';
  import {
    Button,
    Input,
    Label,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { matchesSearch } from '@scylla/ui/utils';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { PROJECT_ROLES, roleLabel, rolesOf } from '@base/features/access';
  import { projectQueries, recentColors } from '@base/features/project';
  import { credentialsMessages as messages } from '@base/features/apps/presentation/messages/credentials.messages.ts';
  import {
    DEFAULT_APP_COLOR,
    DEFAULT_APP_GLYPH,
  } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';

  interface Props {
    workspaceId: string;
    workspaceName: string;
    name: string;
    icon: IconChoice;
    /** Only the admins of the workspace give an icon: `set_app_icon`. */
    canSetIcon: boolean;
    workspaceRole: string;
    /** By project id. An empty role: none. */
    projectRoles: Record<string, string>;
  }

  let {
    workspaceId,
    workspaceName,
    name = $bindable(),
    icon = $bindable(),
    canSetIcon,
    workspaceRole = $bindable(),
    projectRoles = $bindable(),
  }: Props = $props();

  let root = $state<HTMLElement | null>(null);
  const errors = createFieldErrors(() => ({ name: name.trim() === '' && formMessages.required }));

  /** For "Next": shows what is wrong and gives the focus. */
  export const check = (): boolean => errors.check(root);

  const projects = createQuery(() => projectQueries.lookup(workspaceId));
  const failure = $derived(titledLoadFailureOf(projects, messages.projectsLoadError));
  const recent = recentColors();
  const WORKSPACE_CHOICES = rolesOf('workspace');
  /** Below this, all the rows show at once. */
  const FILTER_FROM = 8;
  const allProjects = $derived(projects.data?.items ?? []);
  let filter = $state('');
  const shownProjects = $derived(
    allProjects.filter(project => matchesSearch(filter, [project.name])),
  );

  let showProjects = $state(false);
  const projectCount = $derived(Object.values(projectRoles).filter(Boolean).length);
  const noRole = $derived(t(messages.noRole));
  const labelOf = (role: string) => (role ? roleLabel(role) : noRole);
</script>

<div bind:this={root} class="flex flex-col gap-4">
  {#if canSetIcon}
    <IconField
      value={icon}
      onchange={next => (icon = next)}
      {recent}
      defaultGlyph={DEFAULT_APP_GLYPH}
      defaultColor={DEFAULT_APP_COLOR}
      avatar
    />
  {/if}

  <div class="flex flex-col gap-1.5">
    <Label for="app-name">{t(messages.name)}</Label>
    <Input
      id="app-name"
      bind:value={name}
      placeholder={t(messages.namePlaceholder)}
      autocomplete="off"
      aria-invalid={errors.errorOf('name') ? true : undefined}
      aria-describedby={errors.errorOf('name') ? 'app-name-error' : undefined}
    />
    <FieldMessage id="app-name-error" message={errors.errorOf('name')} />
  </div>

  <div class="flex flex-col gap-1.5">
    <Label for="app-role">{t(messages.roleIn(workspaceName))}</Label>
    <Select type="single" value={workspaceRole} onValueChange={value => (workspaceRole = value)}>
      <SelectTrigger id="app-role" class="w-full">{labelOf(workspaceRole)}</SelectTrigger>
      <SelectContent>
        {#each WORKSPACE_CHOICES as role (role)}
          <SelectItem value={role} label={roleLabel(role)}>{roleLabel(role)}</SelectItem>
        {/each}
      </SelectContent>
    </Select>
  </div>

  <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
    <span class="flex items-center gap-2">
      <FolderIcon class="size-4" aria-hidden="true" />
      {projectCount === 0 ? t(messages.noProjectRoles) : t(messages.someProjectRoles(projectCount))}
    </span>
    <Button
      type="button"
      variant="link"
      size="sm"
      class="h-auto p-0 text-xs"
      aria-expanded={showProjects}
      onclick={() => (showProjects = !showProjects)}
    >
      {t(messages.addProjectRoles)}
    </Button>
  </div>
  {#if showProjects}
    <!-- The filter and the list come and go as one part. -->
    <div class="flex flex-col gap-4" in:unfold out:fold>
      {#if allProjects.length >= FILTER_FROM}
        <SearchField
          size="sm"
          label={t(messages.findProject)}
          placeholder={t(messages.findProject)}
          bind:value={filter}
        />
      {/if}
      <div class="relative -m-1 max-h-50 overflow-y-auto p-1">
        <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
          {#if failure}
            <div out:exit><ErrorState size="compact" {...failure} /></div>
          {:else if !projects.data}
            <div out:exit><ListSkeleton rowClass="h-8 w-full" /></div>
          {:else}
            <ul class="flex flex-col gap-2" in:enter out:exit>
              {#each shownProjects as project (project.id)}
                <li class="flex items-center justify-between gap-3 text-sm">
                  <span class="truncate">{project.name}</span>
                  <Select
                    type="single"
                    value={projectRoles[project.id] ?? ''}
                    onValueChange={value => (projectRoles = { ...projectRoles, [project.id]: value })}
                  >
                    <SelectTrigger class="w-36" aria-label={project.name}>
                      {labelOf(projectRoles[project.id] ?? '')}
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="" label={noRole}>{noRole}</SelectItem>
                      {#each PROJECT_ROLES as role (role)}
                        <SelectItem value={role} label={roleLabel(role)}>{roleLabel(role)}</SelectItem>
                      {/each}
                    </SelectContent>
                  </Select>
                </li>
              {:else}
                <li role="status" class="text-xs text-muted-foreground">
                  {t(allProjects.length > 0 ? messages.noProjectMatch : messages.noProjectInWorkspace)}
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      </div>
    </div>
  {/if}
  <p class="text-xs text-muted-foreground">{t(messages.rolesHint)}</p>
</div>
