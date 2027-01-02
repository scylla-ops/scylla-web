<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { CopyBox } from '@shared/presentation/ui';
  import { type AppHost, isOfficialRunner } from '@base/features/apps/domain/entities/app.entity.ts';
  import {
    dockerUpdateCommand,
    type ServerInfo,
    updateCommand,
  } from '@base/features/apps/domain/structs/runner-install.struct.ts';
  import { addRunnerMessages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  interface Props {
    host: AppHost;
    /** The runner must be updated to run each job: the badge of its version tells it. */
    outdated: boolean;
    server: ServerInfo | undefined;
  }

  let { host, outdated, server }: Props = $props();

  const serverAddress: string = import.meta.env.VITE_API_URL || window.location.origin;
  const official = $derived(isOfficialRunner(host));
  const update = $derived(updateCommand(serverAddress, host.os));
</script>

<div class="mt-4 flex flex-col gap-2 border-t pt-4">
  {#if !outdated && server}
    <p class="text-xs">{t(messages.newVersion(host.version, server.version))}</p>
  {/if}
  {#if official}
    {#if update}
      <CopyBox
        value={update}
        caption={t(messages.installedWithScript)}
        copyToast={t(addRunnerMessages.copied)}
      />
    {/if}
    {#if host.os === 'linux' && server}
      <CopyBox
        value={dockerUpdateCommand(server.runnerImage, host.capacity)}
        caption={t(messages.updateInDocker)}
        layout="lines"
        copyToast={t(addRunnerMessages.copied)}
      />
    {/if}
  {:else}
    <p class="text-xs">
      {t(messages.otherProgram)}
      <code class="font-mono break-all">{host.program}</code>
    </p>
    <p class="text-xs">{t(messages.updateProgram)}</p>
  {/if}
</div>
