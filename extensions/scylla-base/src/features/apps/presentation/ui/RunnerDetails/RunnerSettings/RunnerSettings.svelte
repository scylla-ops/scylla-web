<script lang="ts">
  import PowerIcon from '@lucide/svelte/icons/power';
  import PowerOffIcon from '@lucide/svelte/icons/power-off';
  import {
    Button,
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { NO_VALUE } from '@shared/utils/date-utils.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import type { RunnerPage } from '../runner-page.state.svelte.ts';
  import RunnerAccessCard from '../RunnerAccessCard.svelte';
  import RunnerDangerZone from '../RunnerDangerZone.svelte';
  import RunnerLabelsCard from '../RunnerLabelsCard.svelte';
  import AppIconCard from '../../components/AppIconCard/AppIconCard.svelte';

  let { page }: { page: RunnerPage } = $props();

  const runner = $derived(page.runner!);
</script>

<!-- What decides the jobs of the runner first, then its look, then the actions that stop it. -->
<div class="flex flex-col gap-4">
  <div class="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
    {#if page.canReadAccess}
      <RunnerAccessCard
        runnerId={runner.id}
        workspaceId={page.workspaceId}
        workspaceName={page.workspaceName}
        access={page.access}
        failure={page.accessFailure}
        canChange={page.canChangeAccess}
      />
    {/if}
    <RunnerLabelsCard {runner} canChange={page.canSetLabels} />
    {#if page.canSetIcon}
      <AppIconCard app={runner} onChange={avatar => page.openIcon(avatar)} />
    {/if}
    <Card>
      <CardHeader>
        <CardTitle><h2>{t(messages.jobsAtOnce)}</h2></CardTitle>
        <CardDescription>{t(messages.capacityHint)}</CardDescription>
        <CardAction>
          <span class="text-2xl font-medium tabular-nums">{runner.host?.capacity ?? NO_VALUE}</span>
        </CardAction>
      </CardHeader>
      <CardContent>
        <code class="rounded-md bg-muted px-2 py-1 font-mono text-xs">--capacity &lt;n&gt;</code>
      </CardContent>
    </Card>
  </div>

  {#if page.canManage}
    <Card>
      <CardHeader class="flex flex-wrap items-center gap-4">
        <div class="flex min-w-0 grow basis-64 flex-col gap-2">
          <CardTitle>
            <h2>{t(runner.disabledAt ? messages.enableTitle : messages.disableSection)}</h2>
          </CardTitle>
          <CardDescription>
            {t(runner.disabledAt ? messages.disabledBody : messages.disableSectionBody)}
          </CardDescription>
        </div>
        <CardAction>
          {#if runner.disabledAt}
            <Button onclick={page.enable} disabled={page.isEnabling}>
              <PowerIcon class="size-4" aria-hidden="true" />
              {t(messages.enable)}
            </Button>
          {:else}
            <Button variant="destructive" onclick={() => (page.disabling = true)}>
              <PowerOffIcon class="size-4" aria-hidden="true" />
              {t(messages.disableMenu)}
            </Button>
          {/if}
        </CardAction>
      </CardHeader>
    </Card>
    <RunnerDangerZone onDelete={() => (page.deleting = true)} />
  {/if}
</div>
