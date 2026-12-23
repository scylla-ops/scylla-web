<script lang="ts">
  import ActivityIcon from '@lucide/svelte/icons/activity';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import ServerIcon from '@lucide/svelte/icons/server';
  import SlidersHorizontalIcon from '@lucide/svelte/icons/sliders-horizontal';
  import TerminalIcon from '@lucide/svelte/icons/terminal';
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { scyllaNavigate } from '@platform/context';
  import { isRetrying } from '@scylla/core-sdk';
  import { ConfirmOperationAlertDialog, ErrorState, type LucideIcon } from '@scylla/ui';
  import {
    Skeleton,
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { MessageDescriptor } from '@lingui/core';
  import { setAppCrumbName } from '@base/features/apps/presentation/app-crumb.state.svelte.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { runnersListMessages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';
  import { errorTextOf, isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import AppIconDialog from '../components/AppIconCard/AppIconDialog.svelte';
  import DeleteAppDialog from '../components/DeleteAppDialog/DeleteAppDialog.svelte';
  import DisabledBanner from '../components/DisabledBanner.svelte';
  import RunnerActivity from './RunnerActivity/RunnerActivity.svelte';
  import RunnerHeader from './RunnerHeader.svelte';
  import RunnerJobs from './RunnerJobs/RunnerJobs.svelte';
  import RunnerMachine from './RunnerMachine/RunnerMachine.svelte';
  import RunnerOverview from './RunnerOverview/RunnerOverview.svelte';
  import RunnerSettings from './RunnerSettings/RunnerSettings.svelte';
  import { createRunnerPage } from './runner-page.state.svelte.ts';
  import type { RunnerTab } from './runner-tab.state.svelte.ts';

  let { appId = '' }: { appId?: string } = $props();

  const page = createRunnerPage(() => appId);
  const retrying = $derived(isRetrying(page.details));
  const runner = $derived(page.runner);

  $effect(() => {
    setAppCrumbName(runner?.name || undefined);
    return () => setAppCrumbName(undefined);
  });

  const TABS: Record<RunnerTab, { label: MessageDescriptor; icon: LucideIcon }> = {
    overview: { label: messages.overviewTab, icon: LayoutDashboardIcon },
    jobs: { label: messages.jobsTab, icon: ListChecksIcon },
    activity: { label: messages.activityTab, icon: ActivityIcon },
    settings: { label: messages.settingsTab, icon: SlidersHorizontalIcon },
    machine: { label: messages.machine, icon: ServerIcon },
  };

  /** The next step of a runner with no job: connect it, give it access, or run a pipeline. */
  const emptyAction = $derived(
    page.never && page.canNewCode
      ? { label: t(runnersListMessages.finishSetup), icon: TerminalIcon, onSelect: page.connect }
      : page.access?.kind === 'none' && page.canChangeAccess
        ? {
            label: t(messages.giveAccess),
            icon: FolderIcon,
            onSelect: () => page.tab.select('settings'),
          }
        : {
            label: t(messages.openProjects),
            icon: WorkflowIcon,
            onSelect: () => scyllaNavigate.goToWorkspaceRoute('/projects'),
          },
  );
</script>

{#if isLoadFailed(page.details)}
  <ErrorState
    message={errorTextOf(page.details.error)}
    onRetry={() => void page.details.refetch()}
    {retrying}
  />
{:else if !runner}
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6" aria-busy="true">
    <div class="flex items-center gap-4">
      <Skeleton class="size-12 rounded-xl" />
      <div class="flex flex-col gap-2">
        <Skeleton class="h-7 w-56" />
        <Skeleton class="h-4 w-72" />
      </div>
    </div>
    <Skeleton class="h-8 w-full rounded-lg sm:w-[30rem]" />
    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Skeleton class="h-64 w-full rounded-xl" />
      <Skeleton class="h-64 w-full rounded-xl" />
    </div>
  </div>
{:else}
  <!--
    One column of at most 64 rem, centered. The header and the tabs stay at their place when the
    tab changes: only the content under them changes, and it fades in.
  -->
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-20" data-tour="runner-details">
    <RunnerHeader
      {runner}
      noActiveKey={page.noActiveKey}
      onChangeIcon={page.canSetIcon ? () => page.openIcon() : undefined}
      onConnect={page.canNewCode ? page.connect : undefined}
      onDisable={page.canManage ? () => (page.disabling = true) : undefined}
      onEnable={page.canManage ? page.enable : undefined}
      onDelete={page.canManage ? () => (page.deleting = true) : undefined}
    />

    {#if runner.disabledAt}
      <DisabledBanner
        disabledAt={runner.disabledAt}
        body={t(messages.disabledBody)}
        onEnable={page.canManage ? page.enable : undefined}
        enabling={page.isEnabling}
      />
    {/if}

    <Tabs value={page.tab.current} onValueChange={page.tab.select} class="gap-4">
      <TabsList class="h-9 w-full sm:w-fit" aria-label={t(messages.tabsLabel)}>
        {#each page.tabs as tab (tab)}
          {@const Icon = TABS[tab].icon}
          <TabsTrigger value={tab} class="px-1.5 max-sm:text-[13px] sm:px-3">
            <Icon class="max-sm:hidden" aria-hidden="true" />
            {t(TABS[tab].label)}
          </TabsTrigger>
        {/each}
      </TabsList>
      <TabsContent value="overview">
        {#if page.tab.current === 'overview'}
          <RunnerOverview {page} {emptyAction} />
        {/if}
      </TabsContent>
      {#if page.canReadJobs}
        <TabsContent value="jobs">
          {#if page.tab.current === 'jobs'}
            <RunnerJobs
              workspaceId={page.workspaceId}
              appId={runner.id}
              stats={page.stats.timeline?.stats}
              running={runner.runningJobs}
              {emptyAction}
            />
          {/if}
        </TabsContent>
      {/if}
      {#if page.canReadStats}
        <TabsContent value="activity">
          {#if page.tab.current === 'activity'}
            <RunnerActivity
              stats={page.stats}
              lastRunAt={page.lastRunAt}
              onShowJobs={() => page.tab.select('jobs')}
              {emptyAction}
            />
          {/if}
        </TabsContent>
      {/if}
      <TabsContent value="settings">
        {#if page.tab.current === 'settings'}
          <RunnerSettings {page} />
        {/if}
      </TabsContent>
      <TabsContent value="machine">
        {#if page.tab.current === 'machine'}
          <RunnerMachine {page} />
        {/if}
      </TabsContent>
    </Tabs>
  </div>

  {#if page.canSetIcon}
    <AppIconDialog
      app={runner}
      open={page.iconOpen}
      onOpenChange={open => (page.iconOpen = open)}
      avatar={page.iconAvatar}
    />
  {/if}

  <DeleteAppDialog
    open={page.deleting}
    onOpenChange={open => (page.deleting = open)}
    appId={runner.id}
    appName={runner.name}
    os={runner.host?.os}
    program={runner.host?.program}
    onDeleted={() => scyllaNavigate.goToWorkspaceRoute('/runners')}
  />

  <ConfirmOperationAlertDialog
    open={page.disabling}
    onOpenChange={open => (page.disabling = open)}
    title={t(messages.disableTitle(runner.name))}
    description={t(messages.disableBody)}
    continueLabel={t(messages.disable)}
    isLoading={page.isDisabling}
    onContinue={page.confirmDisable}
  />
{/if}
