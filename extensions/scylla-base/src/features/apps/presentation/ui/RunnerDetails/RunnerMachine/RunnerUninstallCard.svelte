<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { isOfficialRunner } from '@base/features/apps/domain/entities/app.entity.ts';
  import { uninstallCommands } from '@base/features/apps/presentation/runner-uninstall.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import RunnerUninstallBoxes from '../../components/RunnerUninstallBoxes.svelte';

  interface Props {
    /** The system of the machine of the runner. */
    os: string;
    program: string;
  }

  let { os, program }: Props = $props();
</script>

{#if uninstallCommands(os).script}
  <Card class="gap-4">
    <CardHeader>
      <CardTitle><h2>{t(messages.uninstallTitle)}</h2></CardTitle>
      {#if isOfficialRunner({ program })}
        <CardDescription>{t(messages.uninstallHint)}</CardDescription>
      {/if}
    </CardHeader>
    <CardContent>
      <RunnerUninstallBoxes {os} {program} />
    </CardContent>
  </Card>
{/if}
