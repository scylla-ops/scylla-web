<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { isOfficialRunner } from '@base/features/apps/domain/entities/app.entity.ts';
  import { CopyBox } from '@shared/presentation/ui';
  import { uninstallCommands } from '@base/features/apps/presentation/runner-uninstall.ts';
  import { addRunnerMessages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  interface Props {
    /** The system of the machine of the runner. */
    os: string | undefined;
    program?: string;
  }

  let { os, program = '' }: Props = $props();

  const commands = $derived(uninstallCommands(os));
</script>

<!-- A Docker runner reports linux: Linux also shows the Docker command. Nothing with no script. -->
{#if !isOfficialRunner({ program })}
  <div class="flex flex-col gap-2 text-xs">
    <p>
      {t(messages.otherProgram)}
      <code class="font-mono break-all">{program}</code>
    </p>
    <p>{t(messages.uninstallProgram)}</p>
  </div>
{:else if commands.script}
  <div class="flex flex-col gap-2">
    <CopyBox
      value={commands.script}
      caption={t(messages.installedWithScript)}
      copyToast={t(addRunnerMessages.copied)}
    />
    {#if commands.docker}
      <CopyBox
        value={commands.docker}
        caption={t(messages.runsInDocker)}
        layout="lines"
        copyToast={t(addRunnerMessages.copied)}
      />
    {/if}
  </div>
{/if}
