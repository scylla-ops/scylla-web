  /** Adds the label that is typed with no Enter. `false`: it is refused, and the field says why. */
  const addTyped = (): boolean => !field || field.add();

  /** For the save of the page. The labels of a saved pipeline have their own save. */
  export const commit = (): boolean => !!pipelineId || addTyped();<script lang="ts">
  import TagsIcon from '@lucide/svelte/icons/tags';
  import { Permission, can } from '@platform/authz';
  import { createMutation } from '@scylla/core-sdk';
  import { Button, Popover, PopoverContent, PopoverTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { sameRunnerLabels } from '@shared/domain/structs/runner-label.struct.ts';
  import { RunnerLabels, RunnerLabelsField } from '@shared/presentation/ui';
  import { pipelineMutations } from '@base/features/pipeline/presentation/pipeline.queries.ts';
  import { pipelineMessages as messages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';

  interface Props {
    /** A saved pipeline: Save labels sends its labels at once. */
    pipelineId?: string;
    /** The saved labels, or the labels of a new pipeline. */
    labels: readonly string[];
    /** A new pipeline: each change goes to the labels that Create sends with the nodes. */
    onChange?: (labels: string[]) => void;
    disabled?: boolean;
  }

  let { pipelineId, labels, onChange, disabled = false }: Props = $props();

  const save = createMutation(() => pipelineMutations.setRunnerLabels(pipelineId ?? ''));
  const canEdit = $derived(
    can(pipelineId ? Permission.UPDATE_PIPELINE : Permission.CREATE_PIPELINE),
  );

  let open = $state(false);
  let draft = $state<string[]>([]);

  let field = $state<ReturnType<typeof RunnerLabelsField>>();

  /** Adds the label that is typed with no Enter. `false`: it is refused, and the field says why. */
  const addTyped = (): boolean => !field || field.add();

  /** For the save of the page. The labels of a saved pipeline have their own save. */
  export const commit = (): boolean => !!pipelineId || addTyped();

  // The labels of a new pipeline have no Save: a close keeps what is typed, or stays open.
  const setOpen = (next: boolean) => {
    if (!next && !commit()) return;
    if (next) draft = [...labels];
    open = next;
  };

  const submit = () => {
    if (!addTyped()) return;
    if (sameRunnerLabels(draft, labels)) {
      open = false;
      return;
    }
    save.mutate(draft, { onSuccess: () => (open = false) });
  };
</script>

<!--
  A saved pipeline: the labels save at once, apart from the nodes, and the document keeps its
  unsaved changes. A new pipeline: Create sends them, so its first job already asks them.
-->
<Popover bind:open={() => open, setOpen}>
  <PopoverTrigger>
    {#snippet child({ props })}
      <Button
        {...props}
        variant="outline"
        {disabled}
        title={labels.length ? t(messages.runnerLabelsCount(labels.length)) : undefined}
      >
        <TagsIcon aria-hidden="true" />
        <!-- A narrow header shows the icon only; the name stays for a screen reader. -->
        <span class="max-md:sr-only">{t(messages.runnerLabels)}</span>
        {#if labels.length}
          <span
            class="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-secondary px-1 font-mono text-[11px] leading-none text-secondary-foreground"
          >
            {labels.length}
          </span>
        {/if}
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="end" class="flex w-80 flex-col gap-3">
    <div class="flex flex-col gap-1">
      <h3 class="text-sm">{t(messages.runnerLabels)}</h3>
      <p class="text-xs text-muted-foreground">{t(messages.runnerLabelsHint)}</p>
    </div>
    {#if canEdit && !pipelineId}
      <RunnerLabelsField
        bind:this={field}
        {labels}
        onChange={next => onChange?.(next)}
        label={t(messages.runnerLabels)}
        autofocus
      />
      <p class="text-xs text-muted-foreground">{t(messages.runnerLabelsWithCreate)}</p>
    {:else if canEdit}
      <RunnerLabelsField
        bind:this={field}
        labels={draft}
        onChange={next => (draft = next)}
        label={t(messages.runnerLabels)}
        disabled={save.isPending}
        autofocus
      />
      <Button
        class="self-end"
        disabled={save.isPending}
        onclick={submit}
      >
        {t(messages.saveLabels)}
      </Button>
    {:else if labels.length}
      <RunnerLabels {labels} label={t(messages.runnerLabels)} />
    {/if}
  </PopoverContent>
</Popover>
