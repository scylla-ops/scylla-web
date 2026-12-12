<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { uninstallCommands } from '@base/features/apps/presentation/runner-uninstall.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import RunnerUninstallBoxes from '../../components/RunnerUninstallBoxes.svelte';

  interface Props {
    /** The system of the machine of the runner. */
    os: string;
  }

  let { os }: Props = $props();
</script>

{#if uninstallCommands(os).script}
  <Card class="gap-4">
    <CardHeader>
      <CardTitle><h2>{t(messages.uninstallTitle)}</h2></CardTitle>
      <CardDescription>{t(messages.uninstallHint)}</CardDescription>
    </CardHeader>
    <CardContent>
      <RunnerUninstallBoxes {os} />
    </CardContent>
  </Card>
{/if}
