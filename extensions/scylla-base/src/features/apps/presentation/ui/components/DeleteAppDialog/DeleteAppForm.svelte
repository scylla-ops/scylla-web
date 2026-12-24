<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { createFieldErrors, FieldMessage, SubmitButton } from '@scylla/ui';
  import { Button, DialogFooter, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { isOfficialRunner } from '@base/features/apps/domain/entities/app.entity.ts';
  import { uninstallCommands } from '@base/features/apps/presentation/runner-uninstall.ts';
  import RunnerUninstallBoxes from '../RunnerUninstallBoxes.svelte';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  interface Props {
    appId: string;
    appName: string;
    app: boolean;
    /** The system of the machine of the runner: the toast offers its uninstall command. */
    os?: string;
    program?: string;
    close: () => void;
    onDeleted: () => void;
  }

  let { appId, appName, app, os, program = '', close, onDeleted }: Props = $props();

  const official = $derived(isOfficialRunner({ program }));
  const remove = createMutation(() =>
    appMutations.remove(app ? 'app' : 'runner', undefined, official ? os : undefined),
  );

  let typed = $state('');
  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({ name: typed !== appName && messages.nameNotSame }));

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (remove.isPending || !errors.check(form)) return;
    remove.mutate(appId, { onSuccess: onDeleted });
  };
</script>

{#if !app && uninstallCommands(os).script}
  <div class="flex flex-col gap-2">
    {#if official}
      <p class="text-sm text-muted-foreground">{t(messages.deleteUninstallHint)}</p>
    {/if}
    <RunnerUninstallBoxes {os} {program} />
  </div>
{/if}
<form
  bind:this={form}
  id="delete-runner"
  novalidate
  class="flex flex-col gap-1.5"
  onsubmit={submit}
>
  <Label for="delete-runner-name">
    <span class="min-w-0">{t(messages.typeToConfirm(appName))}</span>
  </Label>
  <Input
    id="delete-runner-name"
    bind:value={typed}
    autocomplete="off"
    aria-invalid={errors.errorOf('name') ? true : undefined}
    aria-describedby={errors.errorOf('name') ? 'delete-runner-name-error' : undefined}
  />
  <FieldMessage id="delete-runner-name-error" message={errors.errorOf('name')} />
</form>
<DialogFooter>
  <Button variant="outline" data-dialog-dismiss onclick={close}>{t(messages.cancel)}</Button>
  <SubmitButton
    form="delete-runner"
    variant="destructive"
    label={t(messages.delete)}
    pending={remove.isPending}
  />
</DialogFooter>
