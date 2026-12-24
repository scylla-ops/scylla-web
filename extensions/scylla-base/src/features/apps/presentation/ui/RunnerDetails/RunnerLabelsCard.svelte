<script lang="ts">
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { createMutation } from '@scylla/core-sdk';
  import { ScyllaDialog } from '@scylla/ui';
  import {
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DialogFooter,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import {
    MAX_RUNNER_LABELS,
    sameRunnerLabels,
  } from '@shared/domain/structs/runner-label.struct.ts';
  import { runnerLabelsMessages } from '@shared/presentation/messages/runner-labels.messages.ts';
  import { RunnerLabels, RunnerLabelsField } from '@shared/presentation/ui';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { suggestedLabelsOf } from '@base/features/apps/presentation/presenters/runner-host.presenter.ts';

  interface Props {
    runner: Pick<AppEntity, 'id' | 'labels' | 'automaticLabels' | 'host'>;
    /** `set_app_labels`: the admins of the workspace. */
    canChange: boolean;
  }

  let { runner, canChange }: Props = $props();

  const change = createMutation(() => appMutations.setLabels());

  const suggested = $derived(suggestedLabelsOf(runner));
  const full = $derived(runner.labels.length >= MAX_RUNNER_LABELS);

  const accept = (label: string) =>
    change.mutate({ appId: runner.id, labels: [...runner.labels, label] });

  let open = $state(false);
  let draft = $state<string[]>([]);
  let field = $state<ReturnType<typeof RunnerLabelsField>>();

  const start = () => {
    draft = [...runner.labels];
    open = true;
  };

  const save = () => {
    if (field && !field.add()) return;
    if (sameRunnerLabels(draft, runner.labels)) {
      open = false;
      return;
    }
    change.mutate({ appId: runner.id, labels: draft }, { onSuccess: () => (open = false) });
  };
</script>

{#snippet row(title: string, labels: readonly string[], automatic: readonly string[], none: string)}
  <div class="flex flex-col gap-1.5">
    <h3 class="text-xs text-muted-foreground">{title}</h3>
    {#if labels.length || automatic.length}
      <RunnerLabels {labels} {automatic} label={title} />
    {:else}
      <p class="text-xs text-muted-foreground">{none}</p>
    {/if}
  </div>
{/snippet}

<Card>
  <CardHeader class="flex flex-row items-center justify-between">
    <CardTitle><h2>{t(messages.labels)}</h2></CardTitle>
    {#if canChange}
      <!-- The access card has a Change button too: the name tells them apart. -->
      <Button
        variant="outline"
        size="sm"
        aria-label={t(messages.changeLabelsTitle)}
        onclick={start}
      >
        {t(messages.change)}
      </Button>
    {/if}
  </CardHeader>
  <CardContent class="flex flex-col gap-3 text-sm">
    {@render row(t(messages.adminLabels), runner.labels, [], t(messages.noAdminLabel))}
    {@render row(
      t(runnerLabelsMessages.fromMachine),
      [],
      runner.automaticLabels,
      t(messages.noMachineLabel),
    )}
    {#if suggested.length}
      <div class="flex flex-col gap-1.5">
        <h3 class="text-xs text-muted-foreground">{t(messages.suggestedLabels)}</h3>
        <ul class="flex flex-wrap items-center gap-1" aria-label={t(messages.suggestedLabels)}>
          {#each suggested as label (label)}
            <li class="flex">
              {#if canChange}
                <Button
                  variant="outline"
                  size="xs"
                  class="h-4.5 rounded-full border-dashed font-mono"
                  aria-label={t(messages.addSuggestedLabel(label))}
                  disabled={full || change.isPending}
                  onclick={() => accept(label)}
                >
                  <PlusIcon aria-hidden="true" />
                  {label}
                </Button>
              {:else}
                <Badge variant="outline" class="h-4.5 border-dashed font-mono text-muted-foreground">
                  <span class="[text-box:trim-both_cap_alphabetic]">{label}</span>
                </Badge>
              {/if}
            </li>
          {/each}
        </ul>
        <p class="text-xs text-muted-foreground">{t(messages.suggestedLabelsHint)}</p>
        {#if canChange && full}
          <p class="text-xs text-muted-foreground">{t(messages.labelLimit(MAX_RUNNER_LABELS))}</p>
        {/if}
      </div>
    {/if}
    <p class="text-xs text-muted-foreground">{t(messages.labelsHint)}</p>
  </CardContent>
</Card>

<ScyllaDialog
  {open}
  onOpenChange={next => (open = next)}
  title={t(messages.changeLabelsTitle)}
  description={t(messages.changeLabelsHint)}
  busy={change.isPending}
>
  <RunnerLabelsField bind:this={field} labels={draft} onChange={next => (draft = next)} autofocus />
  <DialogFooter>
    <Button
      variant="outline"
      data-dialog-dismiss
      disabled={change.isPending}
      onclick={() => (open = false)}
    >
      {t(messages.cancel)}
    </Button>
    <Button onclick={save} disabled={change.isPending}>{t(messages.save)}</Button>
  </DialogFooter>
</ScyllaDialog>
