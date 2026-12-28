<script lang="ts">
  import ListIcon from '@lucide/svelte/icons/list';
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { SegmentedControl } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { jobLogMessages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import type { LogDisplay } from '@base/features/jobs/presentation/ui/jobs-log/log-display-settings.state.svelte.ts';

  interface Props {
    display: LogDisplay;
    iconOnly?: boolean;
  }

  let { display, iconOnly = false }: Props = $props();

  const views = $derived([
    { value: 'list' as const, label: t(jobLogMessages.list), icon: ListIcon },
    { value: 'graph' as const, label: t(jobLogMessages.graph), icon: WorkflowIcon },
  ]);
</script>

<!-- How the job page shows its nodes: a saved choice. -->
<SegmentedControl
  size="sm"
  aria-label={t(jobLogMessages.nodesView)}
  value={display.current.nodeView}
  options={views}
  {iconOnly}
  onChange={nodeView => display.set({ nodeView })}
/>
