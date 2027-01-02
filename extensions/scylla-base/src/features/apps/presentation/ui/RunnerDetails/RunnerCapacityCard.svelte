<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { FormDialog, FormItemType, type FormItem } from '@scylla/ui';
  import { Button, Card, CardContent, CardHeader, CardTitle } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { NO_VALUE } from '@shared/utils/date-utils.ts';
  import { tellNoChanges } from '@shared/utils/no-changes.ts';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import {
    MAX_RUNNER_CAPACITY,
    runnerCapacityOf,
  } from '@base/features/apps/domain/structs/runner-capacity.struct.ts';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  interface Props {
    runner: Pick<AppEntity, 'id' | 'capacity' | 'host'>;
    /** `set_app_capacity`: the admins of the workspace. */
    canChange: boolean;
  }

  let { runner, canChange }: Props = $props();

  const change = createMutation(() => appMutations.setCapacity());

  /** The number of the last hello. `null` before the first one: there is no number to change. */
  const machine = $derived(runner.host?.capacity ?? null);

  let open = $state(false);
  /** "Go back" runs: the dialog has the same call. */
  const goingBack = $derived(change.isPending && !open);

  /** From the click: `isPending` comes in a later task, and a double click can be faster. */
  let sending = false;
  const goBack = (capacity: number) => {
    if (sending) return;
    sending = true;
    change.mutate({ appId: runner.id, capacity }, { onSettled: () => (sending = false) });
  };

  const items = $derived<readonly FormItem<'capacity'>[]>([
    {
      id: 'capacity',
      label: t(messages.jobsAtOnce),
      description: t(messages.capacityFieldHint(MAX_RUNNER_CAPACITY, machine ?? runner.capacity)),
      defaultValue: String(runner.capacity),
      type: FormItemType.Input,
      inputType: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
      validate: value =>
        value.trim() && runnerCapacityOf(value) === null
          ? messages.capacityInvalid(MAX_RUNNER_CAPACITY)
          : undefined,
    },
  ]);

  const save = ({ capacity: typed }: { capacity: string }) => {
    const capacity = runnerCapacityOf(typed);
    if (capacity === null) return;
    if (capacity === runner.capacity) {
      tellNoChanges();
      open = false;
      return;
    }
    change.mutate({ appId: runner.id, capacity }, { onSuccess: () => (open = false) });
  };
</script>

<Card>
  <CardHeader class="flex flex-row items-center justify-between">
    <CardTitle><h2>{t(messages.jobsAtOnce)}</h2></CardTitle>
    {#if canChange && machine !== null}
      <!-- The access card has a Change button too: the name tells them apart. -->
      <Button
        variant="outline"
        size="sm"
        aria-label={t(messages.changeCapacityTitle)}
        pending={goingBack}
        onclick={() => (open = true)}
      >
        {t(messages.change)}
      </Button>
    {/if}
  </CardHeader>
  <CardContent class="flex flex-col gap-3 text-sm">
    <!-- The height of the button: nothing moves when it comes or goes. -->
    <div class="flex min-h-8 items-center justify-between gap-3">
      <span class="text-2xl font-medium tabular-nums">
        {machine === null ? NO_VALUE : runner.capacity}
      </span>
      {#if canChange && machine !== null && machine !== runner.capacity}
        <Button
          variant="outline"
          size="sm"
          pending={goingBack}
          onclick={() => goBack(machine)}
        >
          {t(messages.backToMachine(machine))}
        </Button>
      {/if}
    </div>
    <p>
      {#if machine === null}
        {t(messages.noMachineLabel)}
      {:else if machine === runner.capacity}
        {t(messages.capacityFromMachine)}
      {:else}
        {t(messages.capacitySetHere(machine))}
      {/if}
    </p>
    <!-- Before the first connection, nobody has a number to change. -->
    {#if machine !== null}
      <p class="text-xs text-muted-foreground">
        {t(canChange ? messages.capacityHint : messages.capacityHintReader)}
      </p>
    {/if}
  </CardContent>
</Card>

<FormDialog
  {open}
  onOpenChange={next => (open = next)}
  title={t(messages.changeCapacityTitle)}
  description={t(messages.changeCapacityHint)}
  {items}
  submitLabel={t(messages.save)}
  pendingLabel={t(messages.save)}
  isPending={change.isPending}
  onSubmit={save}
/>
