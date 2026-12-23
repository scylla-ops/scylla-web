<script lang="ts">
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { Button, Card, CardContent, CardHeader, CardTitle } from '@scylla/ui/primitives';
  import { enter, ErrorState, exit, ListSkeleton, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { RunnerLabels } from '@shared/presentation/ui';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import type { RunnerAccess } from '@base/features/apps/domain/structs/runner-access.struct.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';

  interface Props {
    runner: Pick<AppEntity, 'labels' | 'automaticLabels'>;
    /** `undefined` while it loads. */
    access: RunnerAccess | undefined;
    /** The access did not load. */
    failure?: LoadFailure;
    /** `list_workspace_members`: without it, the card shows the labels only. */
    canReadAccess: boolean;
    workspaceName: string;
    /** Opens the Settings tab. */
    onManage: () => void;
  }

  let { runner, access, failure, canReadAccess, workspaceName, onManage }: Props = $props();
</script>

<Card class="gap-4">
  <CardHeader class="flex flex-row items-center justify-between gap-3">
    <CardTitle>
      <h2>{t(canReadAccess ? messages.accessAndLabels : messages.labels)}</h2>
    </CardTitle>
    <Button variant="ghost" size="sm" class="-my-1" onclick={onManage}>
      {t(messages.manage)}
      <ChevronRightIcon class="size-4" aria-hidden="true" />
    </Button>
  </CardHeader>
  <CardContent class="flex flex-col gap-3 text-sm">
    {#if canReadAccess}
      <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
        {#if failure}
          <div out:exit><ErrorState size="compact" {...failure} /></div>
        {:else if !access}
          <div out:exit><ListSkeleton rows={1} rowClass="h-5 w-40" /></div>
        {:else if access.kind === 'none'}
          <p class="flex items-center gap-2" role="status" in:enter out:exit>
            <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
            {t(messages.noAccess)}
          </p>
        {:else}
          <p class="flex min-w-0 items-center gap-2" in:enter out:exit>
            <FolderIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="min-w-0 truncate">
              {access.kind === 'all'
                ? t(messages.allProjectsOf(workspaceName))
                : access.projects.map(project => project.name).join(', ')}
            </span>
          </p>
        {/if}
      </div>
    {/if}
    {#if runner.labels.length || runner.automaticLabels.length}
      <RunnerLabels
        labels={runner.labels}
        automatic={runner.automaticLabels}
        label={t(messages.labels)}
      />
    {:else}
      <p class="text-xs text-muted-foreground">{t(messages.noAdminLabel)}</p>
    {/if}
  </CardContent>
</Card>
