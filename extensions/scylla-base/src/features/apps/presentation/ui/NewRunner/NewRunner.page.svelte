<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { ErrorState, FormActions, PageFrame, PageHeader } from '@scylla/ui';
  import { Button, Skeleton } from '@scylla/ui/primitives';
  import { createNow } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import {
    type InstallWay,
    secondsLeft,
  } from '@base/features/apps/domain/structs/runner-install.struct.ts';
  import { addRunnerMessages as messages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';
  import { runnerPageMessages as pageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import UnsavedChanges from '@shared/presentation/ui/UnsavedChanges/UnsavedChanges.svelte';
  import RunnerStep from './RunnerStep.svelte';
  import ConnectedStep from './ConnectedStep.svelte';
  import InstallStep from './InstallStep/InstallStep.svelte';
  import LeaveRunnerDialog from './LeaveRunnerDialog.svelte';
  import LiveStatus from './LiveStatus.svelte';
  import NameStep from './NameStep.svelte';
  import { INSTALL_WAYS } from './install-ways.registry.ts';
  import { createLeavePrompt } from './leave-prompt.state.svelte.ts';
  import { createNewRunner } from './new-runner.state.svelte.ts';

  let { appId = '' }: { appId?: string } = $props();

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');

  const page = createNewRunner(() => ({ workspaceId, appId }));
  const prompt = createLeavePrompt(() => ({
    active: page.waitsForMachine,
    runner: page.runner,
    deleting: page.deleting,
    remove: page.remove,
  }));
  const now = createNow(() => page.step === 'install');

  let way = $state<InstallWay>('linux');

  const step = $derived(page.step);
  const name = $derived(page.runner?.name ?? '');
  const access = $derived(
    page.projectCount === null
      ? ''
      : page.projectCount === 0
        ? t(messages.allProjects)
        : t(messages.projectCount(page.projectCount)),
  );
  const title = $derived(
    !page.runner || page.firstMachine ? t(messages.pageTitle) : t(messages.installTitle(name)),
  );
  const expired = $derived(
    !!page.joinCode && secondsLeft(page.joinCode.expiresAt, new Date(now.value)) <= 0,
  );

  const toRunners = () => scyllaNavigate.goToWorkspaceRoute('/runners');
</script>

<PageFrame width="column" data-tour="add-runner-page">
  <PageHeader {title} description={t(messages.blurb)} />

  {#if page.failed}
    <!-- The read of the runner was rejected: no retry, the way out is the list. -->
    <ErrorState message={t(messages.runnerLoadError)}>
      <Button variant="outline" onclick={toRunners}>{t(messages.backToRunners)}</Button>
    </ErrorState>
  {:else}
    <ol class="flex flex-col">
      <RunnerStep
        number={1}
        state={step === 'name' ? 'current' : 'done'}
        title={t(messages.stepName)}
        summary={step === 'name' || !name ? undefined : [name, access].filter(Boolean).join(' · ')}
        open={step === 'name'}
      >
        <NameStep
          {workspaceId}
          bind:name={page.name}
          bind:icon={page.icon}
          canSetIcon={page.canSetIcon}
          bind:projectIds={page.projectIds}
          bind:someProjects={page.someProjects}
          pending={page.adding}
          onAdd={page.add}
          onCancel={toRunners}
        />
      </RunnerStep>

      <RunnerStep
        number={2}
        state={step === 'name' ? 'todo' : step === 'install' ? 'current' : 'done'}
        title={t(messages.stepInstall)}
        summary={step === 'install'
          ? t(messages.runThis)
          : step === 'connected'
            ? `${t(INSTALL_WAYS[way].label)} · ${t(INSTALL_WAYS[way].tool)}`
            : undefined}
        open={step === 'install'}
      >
        <div class="flex flex-col gap-4">
          {#if !page.accessGranted}
            <div
              class="flex items-center gap-3 rounded-lg border border-warning/60 bg-warning/10 p-3"
              role="alert"
            >
              <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
              <div class="flex flex-col gap-1">
                <p class="text-sm font-medium">{t(pageMessages.addedWithoutAccess)}</p>
                <p class="text-xs text-muted-foreground">
                  {t(pageMessages.addedWithoutAccessBody(name))}
                </p>
              </div>
            </div>
          {/if}
          {#if page.joinCode}
            <InstallStep
              joinCode={page.joinCode}
              now={now.value}
              onNewCode={page.newCode}
              renewing={page.renewing}
              bind:way
            />
          {:else}
            <Skeleton class="h-64 w-full rounded-lg" />
          {/if}
        </div>
      </RunnerStep>

      <RunnerStep
        number={3}
        state={step === 'connected' ? 'done' : 'todo'}
        title={step === 'connected' ? t(messages.onlineTitle(name)) : t(messages.stepConnected)}
        open={(step === 'install' && !!page.joinCode) || (step === 'connected' && !!page.runner)}
        last
      >
        {#if step === 'connected' && page.runner}
          <ConnectedStep
            app={page.runner}
            projectCount={page.projectCount}
            onOpen={() => scyllaNavigate.goToRunnerDetails(page.runner?.id ?? '')}
            onAddAnother={() => scyllaNavigate.goToWorkspaceRoute('/runners/new')}
          />
        {:else}
          <LiveStatus {way} joined={page.joining} {expired} now={now.value} />
        {/if}
      </RunnerStep>
    </ol>
    {#if step === 'install'}
      <!-- The runner exists: this is not "Cancel". -->
      <FormActions>
        <Button variant="outline" onclick={toRunners}>{t(messages.backToRunners)}</Button>
      </FormActions>
    {/if}
  {/if}
</PageFrame>

<UnsavedChanges dirty={page.dirty} />

<LeaveRunnerDialog
  open={prompt.open}
  {name}
  deleting={prompt.deleting}
  onStay={prompt.stay}
  onKeep={prompt.keep}
  onDelete={prompt.delete}
/>
