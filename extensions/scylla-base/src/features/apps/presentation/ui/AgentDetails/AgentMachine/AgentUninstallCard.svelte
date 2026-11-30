<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { uninstallCommands } from '@base/features/apps/presentation/agent-uninstall.ts';
  import { agentPageMessages as messages } from '@base/features/apps/presentation/messages/agent-page.messages.ts';
  import AgentUninstallBoxes from '../../components/AgentUninstallBoxes.svelte';

  interface Props {
    /** The system of the machine of the agent. */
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
      <AgentUninstallBoxes {os} />
    </CardContent>
  </Card>
{/if}
