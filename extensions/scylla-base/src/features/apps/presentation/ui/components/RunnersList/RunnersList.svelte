<script lang="ts">
  import BotIcon from '@lucide/svelte/icons/bot';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { can, Permission } from '@platform/authz';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    CARD_LAYOUT_WIDTH_PX,
    AddRow,
    ConfirmOperationAlertDialog,
    EmptyState,
    enter,
    ErrorState,
    FeatureHeader,
    ListSkeleton,
    PageFrame,
    SearchField,
    SegmentedControl,
    type SegmentedDot,
  } from '@scylla/ui';
  import {
    Skeleton,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
    TABLE_NAME_COLUMN_CLASS,
    TABLE_TEXT_COLUMN_CLASS,
  } from '@scylla/ui/primitives';
  import { createCompactContainer, createDialogTarget } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import {
    isLoadFailed,
    loadFailureOf,
    oneFailureOf,
    titledLoadFailureOf,
  } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { cn } from '@scylla/ui/utils';
  import { RunnerLabels, IdentityAvatar } from '@shared/presentation/ui';
  import { NO_VALUE } from '@shared/utils/date-utils.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import {
    type AppEntity,
    isOfficialRunner,
  } from '@base/features/apps/domain/entities/app.entity.ts';
  import {
    RUNNER_FILTERS,
    countByFilter,
    dailyJobs,
    matchesFilter,
    matchesSearch,
    summarizeRunners,
    type RunnerFilter,
  } from '@base/features/apps/domain/structs/runner-list.struct.ts';
  import { endedJobs, sumOutcomes } from '@base/features/apps/domain/structs/runner-stats.struct.ts';
  import type { RunnerAccess } from '@base/features/apps/domain/structs/runner-access.struct.ts';
  import { appMutations, appQueries } from '@base/features/apps/presentation/apps.queries.ts';
  import Sparkline from '../Sparkline/Sparkline.svelte';
  import RunnerCard from './RunnerCard.svelte';
  import RunnerStatCards from './RunnerStatCards.svelte';
  import RunnerStatusCell from './RunnerStatusCell.svelte';
  import { RUNNER_SKELETON_CARD } from './runner-card.ts';
  import RunnerUninstallBoxes from '../RunnerUninstallBoxes.svelte';
  import { uninstallCommands } from '@base/features/apps/presentation/runner-uninstall.ts';
  import { runnerPageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import AppRowMenu from '../AppRowMenu/AppRowMenu.svelte';
  import { runnersListMessages as messages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);
  /** The borders of the four cells of `RunnerStatCards`, for its skeleton. */
  const RUNNER_STAT_CELLS = [
    'border-b lg:border-r lg:border-b-0',
    'border-b border-l lg:border-b-0',
    'lg:border-x',
    'border-l lg:border-l-0',
  ];
  /** The widths of the five filters (All, Online, Offline, Never connected, Disabled). */
  const RUNNER_FILTER_WIDTHS = ['w-14', 'w-[93px]', 'w-[94px]', 'w-40', 'w-[107px]'];

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const target = $derived({ workspaceId });

  const canCreate = $derived(can(Permission.CREATE_APP, target));
  const canManage = $derived(can(Permission.DELETE_APP, target));
  const canReadAccess = $derived(can(Permission.LIST_WORKSPACE_MEMBERS, target));

  const runners = createQuery(() => appQueries.list(workspaceId, 'runners'));
  const stats = createQuery(() => appQueries.runnerStats(workspaceId));
  /** Only the runners replace the list. "Try again" then reads the figures too: their poll is slow. */
  const failure = $derived.by(() => {
    const own = titledLoadFailureOf(runners, runnerPageMessages.runnersLoadError);
    return own && oneFailureOf([own, loadFailureOf(stats)]);
  });
  const runnerIds = $derived((runners.data ?? []).map(runner => runner.id));
  const access = createQuery(() => ({
    ...appQueries.runnerAccess(workspaceId, runnerIds, canReadAccess),
    meta: { toastsLoadError: true },
  }));

  const disable = createMutation(() => appMutations.disable());
  const enable = createMutation(() => appMutations.enable());

  let filter = $state<RunnerFilter>('all');
  let search = $state('');
  const disabling = createDialogTarget<AppEntity>();
  const deleting = createDialogTarget<AppEntity>();
  const remove = createMutation(() =>
    appMutations.remove(
      'runner',
      undefined,
      isOfficialRunner({ program: deleting.shown?.host?.program ?? '' }) ? deleting.shown?.host?.os : undefined,
    ),
  );

  const all = $derived(runners.data ?? []);
  const counts = $derived(countByFilter(all));
  const summary = $derived(summarizeRunners(all));
  const shown = $derived(
    all.filter(runner => matchesFilter(runner, filter) && matchesSearch(runner, search)),
  );
  /** Why a runner shows no job: nothing while the page does not know. */
  const noJobReason = $derived(
    stats.data
      ? t(messages.noJob)
      : isLoadFailed(stats)
        ? t(messages.figuresNotLoaded)
        : undefined,
  );
  const outcomes = $derived(
    stats.data ? sumOutcomes([...stats.data.values()].map(item => item.outcomes)) : null,
  );

  const FILTER_LABEL = {
    all: messages.filterAll,
    online: messages.filterOnline,
    offline: messages.filterOffline,
    never: messages.filterNever,
    disabled: messages.filterDisabled,
  } as const;

  const filters = $derived(
    layout.isCompact
      ? RUNNER_FILTERS.filter(
          value => value !== 'disabled' || counts.disabled > 0 || filter === 'disabled',
        )
      : RUNNER_FILTERS,
  );
  const filterLabel = (value: RunnerFilter) =>
    layout.isCompact && value === 'never' ? messages.filterNeverShort : FILTER_LABEL[value];

  const FILTER_DOT: Record<Exclude<RunnerFilter, 'all'>, SegmentedDot> = {
    online: { color: 'text-success', pulse: true },
    offline: { color: 'text-muted-foreground' },
    never: { color: 'text-info', hollow: true },
    disabled: { color: 'text-muted-foreground', hollow: true },
  };
  const filterOptions = $derived(
    filters.map(value => ({
      value,
      label: t(filterLabel(value)),
      count: counts[value],
      dot: value === 'all' ? undefined : FILTER_DOT[value],
    })),
  );

  const accessLabel = (value: RunnerAccess | undefined) => {
    if (!value) return '';
    if (value.kind === 'all') return t(messages.allProjects);
    if (value.kind === 'none') return t(messages.noProject);
    return value.projects.map(project => project.name).join(', ');
  };

  const openRunner = (id: string) => scyllaNavigate.goToWorkspaceRoute(`/runners/${id}`);
  const addRunner = () => scyllaNavigate.goToWorkspaceRoute('/runners/new');
  /** A new join code, and the install step of the page of a new runner. */
  const connect = (runner: AppEntity) =>
    scyllaNavigate.goToWorkspaceRoute(`/runners/${runner.id}/connect`);

  const SEARCH_ID = 'runners-search';
  const clearFilters = () => {
    filter = 'all';
    search = '';
    document.getElementById(SEARCH_ID)?.focus();
  };
</script>

{#snippet uninstallBoxes()}
  {#if uninstallCommands(deleting.shown?.host?.os).script}
    <div class="flex flex-col gap-2">
      {#if isOfficialRunner({ program: deleting.shown?.host?.program ?? '' })}
        <p class="text-sm text-muted-foreground">{t(runnerPageMessages.deleteUninstallHint)}</p>
      {/if}
      <RunnerUninstallBoxes os={deleting.shown?.host?.os} program={deleting.shown?.host?.program} />
    </div>
  {/if}
{/snippet}

{#snippet noMatch()}
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title={t(messages.noMatch)}
    description={t(messages.noMatchHint)}
    action={{ label: t(messages.clearFilters), icon: XIcon, onSelect: clearFilters }}
  />
{/snippet}

<!-- The same menu in the row of the table and in the card of a phone. -->
{#snippet actions(runner: AppEntity)}
  <AppRowMenu
    app={runner}
    openLabel={t(messages.openRunner)}
    onOpen={() => openRunner(runner.id)}
    onConnect={canCreate ? () => connect(runner) : undefined}
    onDisable={canManage ? () => disabling.open(runner) : undefined}
    onEnable={canManage ? () => enable.mutate(runner.id) : undefined}
    onDelete={canManage ? () => deleting.open(runner) : undefined}
  />
{/snippet}

{#snippet blurb()}
  <p class="text-sm text-muted-foreground">{t(messages.blurb)}</p>
{/snippet}

<PageFrame data-tour="runners" {@attach layout.measure}>
  <FeatureHeader
    label={t(messages.runner)}
    pluralLabel={t(messages.runners)}
    count={runners.data?.length}
    underLabel={blurb}
    onNew={addRunner}
    newLabel={t(messages.add)}
    canNew={canCreate}
    newDeniedReason={t(messages.onlyAdmins)}
  />

  {#if failure}
    <ErrorState {...failure} />
  {:else if runners.isPending}
    <!-- The stat cards and the toolbar show counts: bars at their height, then the table. -->
    {#if layout.isCompact}
      <div class="flex h-4 items-center" aria-hidden="true">
        <Skeleton class="h-3 w-56" />
      </div>
    {:else}
      <!-- The grid of `RunnerStatCards`: four cells in a row, or two rows below 1024 px. -->
      <div
        data-part="runner-stats-skeleton"
        class="skeleton-frame grid grid-cols-2 overflow-hidden rounded-xl border lg:grid-cols-4"
        aria-hidden="true"
      >
        {#each RUNNER_STAT_CELLS as cell, index (index)}
          <div class={cn('flex flex-col gap-2 p-5', cell)}>
            <div class="flex h-4 items-center"><Skeleton class="h-3 w-24" /></div>
            <div class="flex h-7 items-center"><Skeleton class="h-5 w-16" /></div>
            {#if index >= 2}
              <div class="flex h-4 items-center"><Skeleton class="h-3 w-32" /></div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
    <div
      class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center"
      aria-hidden="true"
    >
      <Skeleton data-part="runner-search-skeleton" class="h-11 w-full md:h-8 md:w-72" />
      <!-- The five filters wrap on two rows in a narrow column, as the real ones. -->
      <div data-part="runner-filters-skeleton" class="flex max-w-full flex-wrap gap-0.5 p-0.5">
        {#each RUNNER_FILTER_WIDTHS as width, index (index)}
          <Skeleton class={cn('h-7 rounded-full', width)} />
        {/each}
      </div>
    </div>
    <ListSkeleton
      variant="table"
      rows={5}
      class="gap-3"
      rowClass="{RUNNER_SKELETON_CARD} rounded-xl"
    />
  {:else if all.length === 0}
    <EmptyState
      icon={BotIcon}
      title={canCreate ? t(messages.firstTitle) : t(messages.emptyTitle)}
      description={canCreate ? t(messages.firstBody) : t(messages.askAdmin)}
      action={canCreate ? { label: t(messages.add), onSelect: addRunner } : undefined}
    />
  {:else}
    {#if layout.isCompact}
      <p class="text-xs text-muted-foreground">
        {t(messages.phoneOnline(summary.online, summary.total))} ·
        {t(messages.jobsRunning(summary.runningJobs))}
      </p>
    {:else}
      <RunnerStatCards {summary} {outcomes} />
    {/if}

    <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <SearchField
        id={SEARCH_ID}
        bind:value={search}
        placeholder={t(messages.search)}
        label={t(messages.search)}
        shortcut
      />
      <SegmentedControl
        value={filter}
        options={filterOptions}
        onChange={next => (filter = next)}
        aria-label={t(messages.filterLabel)}
      />
    </div>

    <!-- The fade is here: in a nested block, the cards or the table would come with none. -->
    <div in:enter>
      {#if layout.isCompact}
        <div class="flex flex-col gap-3">
          {#each shown as runner (runner.id)}
            {@const runnerStats = stats.data?.get(runner.id)}
            <RunnerCard
              {runner}
              access={canReadAccess ? accessLabel(access.data?.get(runner.id)) : ''}
              jobs={runnerStats ? dailyJobs(runnerStats) : []}
              total={runnerStats ? endedJobs(runnerStats.outcomes) : 0}
              {noJobReason}
              onOpen={() => openRunner(runner.id)}
              onFinishSetup={canCreate ? () => connect(runner) : undefined}
              {actions}
            />
          {:else}
            {@render noMatch()}
          {/each}
        </div>
      {:else}
        <TableFrame class="@container">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead class={TABLE_NAME_COLUMN_CLASS}>{t(messages.columnRunner)}</TableHead>
                <TableHead>{t(messages.columnStatus)}</TableHead>
                <TableHead>{t(messages.columnLabels)}</TableHead>
                {#if canReadAccess}
                  <TableHead class={TABLE_TEXT_COLUMN_CLASS}>{t(messages.columnAccess)}</TableHead>
                {/if}
                <!-- In a narrow frame, the page of the runner has them. -->
                <TableHead class="@max-3xl:hidden">{t(messages.columnJobs)}</TableHead>
                <TableHead class="w-16"><span class="sr-only">{t(messages.columnActions)}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each shown as runner (runner.id)}
                {@const runnerStats = stats.data?.get(runner.id)}
                {@const total = runnerStats ? endedJobs(runnerStats.outcomes) : 0}
                <TableRow class="h-14">
                  <TableCell class={TABLE_NAME_COLUMN_CLASS}>
                    <button
                      type="button"
                      class="flex max-w-full items-center gap-3 text-left"
                      onclick={() => openRunner(runner.id)}
                    >
                      <IdentityAvatar profile={runnerProfile(runner)} kind="runner" />
                      <span class="flex min-w-0 flex-col">
                        <span
                          class="truncate font-mono font-medium hover:underline"
                          data-hint={runner.name}
                        >
                          {runner.name}
                        </span>
                        <span
                          class="truncate text-xs text-muted-foreground"
                          data-hint={runner.host?.hostname}
                        >
                          {runner.host?.hostname ?? t(messages.neverSaidHello)}
                        </span>
                      </span>
                    </button>
                  </TableCell>
                  <TableCell>
                    <RunnerStatusCell
                      {runner}
                      onFinishSetup={canCreate ? () => connect(runner) : undefined}
                    />
                  </TableCell>
                  <TableCell>
                    {#if runner.labels.length || runner.automaticLabels.length}
                      <RunnerLabels
                        labels={runner.labels}
                        automatic={runner.automaticLabels}
                        label={t(messages.columnLabels)}
                      />
                    {:else}
                      <span class="text-muted-foreground">{NO_VALUE}</span>
                    {/if}
                  </TableCell>
                  {#if canReadAccess}
                    {@const label = accessLabel(access.data?.get(runner.id))}
                    <TableCell class={cn('truncate', TABLE_TEXT_COLUMN_CLASS)} data-hint={label}>
                      {label}
                    </TableCell>
                  {/if}
                  <TableCell class="@max-3xl:hidden">
                    {#if runnerStats && total > 0}
                      <span class="flex items-center gap-3">
                        <Sparkline values={dailyJobs(runnerStats)} label={t(messages.jobsTotal(total))} />
                        <span class="font-mono tabular-nums">{total}</span>
                      </span>
                    {:else}
                      <span class="text-muted-foreground" data-hint={noJobReason}>
                        <span aria-hidden="true">{NO_VALUE}</span><span class="sr-only">{noJobReason}</span>
                      </span>
                    {/if}
                  </TableCell>
                  <TableCell>
                    {@render actions(runner)}
                  </TableCell>
                </TableRow>
              {:else}
                <!-- A plain row: only the state fades in. The state has the width of the frame (a
                  container), and stays in view when the narrow frame scrolls the table. -->
                <tr>
                  <TableCell colspan={canReadAccess ? 6 : 5} class="p-0 whitespace-normal">
                    <div class="sticky left-0 w-[100cqw]">{@render noMatch()}</div>
                  </TableCell>
                </tr>
              {/each}
            </TableBody>
          </Table>
        </TableFrame>
      {/if}
      <AddRow
        label={t(messages.add)}
        shown={canCreate && filter === 'all' && search.trim() === ''}
        onclick={addRunner}
      />
    </div>
  {/if}
</PageFrame>

<ConfirmOperationAlertDialog
  open={!!disabling.current}
  onOpenChange={open => {
    if (!open) disabling.close();
  }}
  title={t(messages.disableTitle(disabling.shown?.name ?? ''))}
  description={t(messages.disableBody)}
  continueLabel={t(messages.disable)}
  isLoading={disable.isPending}
  onContinue={() => {
    if (disabling.current) disable.mutate(disabling.current.id, { onSuccess: disabling.close });
  }}
/>

<ConfirmOperationAlertDialog
  open={!!deleting.current}
  onOpenChange={open => {
    if (!open) deleting.close();
  }}
  title={t(messages.deleteTitle(deleting.shown?.name ?? ''))}
  description={t(messages.deleteBody)}
  continueLabel={t(messages.delete)}
  isLoading={remove.isPending}
  body={uninstallBoxes}
  onContinue={() => {
    if (deleting.current) remove.mutate(deleting.current.id, { onSuccess: deleting.close });
  }}
/>
