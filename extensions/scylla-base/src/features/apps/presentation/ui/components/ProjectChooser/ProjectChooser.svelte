<script lang="ts">
  import { createQuery } from '@scylla/core-sdk';
  import {
    enter,
    ErrorState,
    exit,
    FieldMessage,
    ListSkeleton,
    MORPH_BOX_CLASS,
    morphHeight,
    SearchField,
  } from '@scylla/ui';
  import { Checkbox, Label, RadioGroup, RadioGroupItem } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn, matchesSearch } from '@scylla/ui/utils';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { projectQueries } from '@base/features/project';
  import { addRunnerMessages as messages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';

  interface Props {
    workspaceId: string;
    /** `true`: the list of the projects shows. */
    someProjects: boolean;
    projectIds: string[];
    /** After a submit: "Some projects" with no project. */
    error?: string;
    /** Below the list. */
    hint?: string;
  }

  let {
    workspaceId,
    someProjects = $bindable(),
    projectIds = $bindable(),
    error,
    hint,
  }: Props = $props();

  /** Below this, all the rows show at once. */
  const FILTER_FROM = 8;

  const id = $props.id();
  const projects = createQuery(() => projectQueries.lookup(workspaceId));
  const failure = $derived(titledLoadFailureOf(projects, messages.projectsLoadError));
  const all = $derived(projects.data?.items ?? []);
  const noProject = $derived(projects.isSuccess && all.length === 0);
  let filter = $state('');
  const shown = $derived(all.filter(project => matchesSearch(filter, [project.name])));

  const choices = $derived([
    { value: 'all', title: messages.allProjects, body: messages.allProjectsBody, disabled: false },
    {
      value: 'some',
      title: messages.someProjects,
      body: noProject ? messages.noProjectInWorkspace : messages.someProjectsBody,
      disabled: noProject && !someProjects,
    },
  ]);

  const choose = (projectId: string, chosen: boolean) => {
    projectIds = chosen ? [...projectIds, projectId] : projectIds.filter(item => item !== projectId);
  };
</script>

<fieldset class="flex flex-col gap-3" data-invalid={error ? true : undefined}>
  <legend class="mb-2 text-sm font-medium">{t(messages.takesJobsFrom)}</legend>
  <RadioGroup
    class="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-3"
    aria-describedby={error ? `${id}-error` : undefined}
    value={someProjects ? 'some' : 'all'}
    onValueChange={value => (someProjects = value === 'some')}
  >
    {#each choices as choice (choice.value)}
      {@const checked = (choice.value === 'some') === someProjects}
      <Label
        class={cn(
          'flex items-center gap-3 rounded-lg border p-3 font-normal transition-colors',
          checked ? 'border-primary bg-primary-subtle' : 'hover:bg-muted/50',
          choice.disabled
            ? 'cursor-not-allowed opacity-60 hover:bg-transparent'
            : 'cursor-pointer',
        )}
      >
        <RadioGroupItem
          value={choice.value}
          disabled={choice.disabled}
          aria-labelledby="{id}-{choice.value}"
          aria-describedby="{id}-{choice.value}-body"
        />
        <span class="flex flex-col gap-0.5">
          <span id="{id}-{choice.value}" class="text-sm leading-5 font-medium">
            {t(choice.title)}
          </span>
          <span id="{id}-{choice.value}-body" class="text-xs text-muted-foreground">
            {t(choice.body)}
          </span>
        </span>
      </Label>
    {/each}
  </RadioGroup>
  {#if someProjects}
    {#if all.length >= FILTER_FROM}
      <SearchField
        size="sm"
        label={t(messages.findProject)}
        placeholder={t(messages.findProject)}
        bind:value={filter}
        onkeydown={event => {
          // A form can hold this field: Enter must not send it.
          if (event.key === 'Enter') event.preventDefault();
        }}
      />
    {/if}
    <div class="relative max-h-48 overflow-y-auto rounded-md border px-3 py-1">
      <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
        {#if failure}
          <div out:exit><ErrorState size="compact" {...failure} /></div>
        {:else if !projects.data}
          <div out:exit><ListSkeleton class="gap-3 py-1.5" rowClass="h-5 w-full" /></div>
        {:else}
          <div in:enter out:exit>
            {#each shown as project (project.id)}
              <Label class="flex items-center gap-2 py-1.5 font-normal">
                <Checkbox
                  checked={projectIds.includes(project.id)}
                  onCheckedChange={value => choose(project.id, value === true)}
                />
                {project.name}
              </Label>
            {:else}
              {#if all.length > 0}
                <p role="status" class="py-1.5 text-xs text-muted-foreground">
                  {t(messages.noProjectMatch)}
                </p>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}
  <FieldMessage id="{id}-error" message={error} />
  {#if hint}
    <p class="text-xs text-muted-foreground">{hint}</p>
  {/if}
</fieldset>
