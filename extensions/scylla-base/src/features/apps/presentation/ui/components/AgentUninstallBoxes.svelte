<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { CopyBox } from '@shared/presentation/ui';
  import { uninstallCommands } from '@base/features/apps/presentation/agent-uninstall.ts';
  import { addAgentMessages } from '@base/features/apps/presentation/messages/add-agent.messages.ts';
  import { agentPageMessages as messages } from '@base/features/apps/presentation/messages/agent-page.messages.ts';

  interface Props {
    /** The system of the machine of the agent. */
    os: string | undefined;
  }

  let { os }: Props = $props();

  const commands = $derived(uninstallCommands(os));
</script>

<!-- A Docker agent reports linux: Linux also shows the Docker command. Nothing with no script. -->
{#if commands.script}
  <div class="flex flex-col gap-2">
    <CopyBox
      value={commands.script}
      caption={t(messages.installedWithScript)}
      copyToast={t(addAgentMessages.copied)}
    />
    {#if commands.docker}
      <CopyBox
        value={commands.docker}
        caption={t(messages.runsInDocker)}
        layout="lines"
        copyToast={t(addAgentMessages.copied)}
      />
    {/if}
  </div>
{/if}
