<script lang="ts">
  import FileTextIcon from '@lucide/svelte/icons/file-text';
  import PlayIcon from '@lucide/svelte/icons/play';
  import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
  import { Permission, can } from '@platform/authz';
  import { contextStore } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import { cn } from '@scylla/ui/utils';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { jobMutations } from '@base/features/jobs';
  import { triggerMutations } from '@base/features/triggers';
  import type { AttentionItem } from '@base/features/dashboard/domain/structs/attention.struct.ts';
  import { attentionMessages } from '@base/features/dashboard/presentation/messages/attention.messages.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { attentionLink, enterPlace } from '../widget-navigation.ts';

  interface Props {
    item: AttentionItem;
    class?: string;
  }

  let { item, class: className }: Props = $props();

  const rerun = createMutation(() => jobMutations.rerun(item.pipelineId));
  const fireNow = createMutation(() => triggerMutations.fireNow(item.pipelineId));

  const job = $derived(item.job && item.projectId ? item.job : null);
  const fire = $derived(item.fire && item.projectId ? item.fire : null);
  const canRerun = $derived(
    !!job && (item.kind === 'job-failed' || item.kind === 'job-orphaned') && can(Permission.CREATE_JOB),
  );
  const canFire = $derived(!!fire && can(Permission.MANAGE_TRIGGERS));

  const enterProject = () => contextStore.getState().setProject(item.projectId, item.projectName);

  const link = $derived(attentionLink(item));
</script>

<div class={cn('flex shrink-0 items-center gap-1', className)}>
  {#if job}
    {#if canRerun}
      <Button
        variant="outline"
        size="xs"
        disabled={rerun.isPending}
        onclick={() => {
          enterProject();
          rerun.mutate(job.id);
        }}
      >
        <RotateCwIcon aria-hidden="true" />
        {t(widgetMessages.rerun)}
      </Button>
    {/if}
    {#if item.kind !== 'job-orphaned' && link}
      <Button variant="outline" size="xs" href={link.href} onclick={link.place && enterPlace(link.place)}>
        {#if item.kind === 'approval-waiting'}
          {t(widgetMessages.review)}
        {:else}
          <FileTextIcon aria-hidden="true" />
          {t(attentionMessages.logs)}
        {/if}
      </Button>
    {/if}
  {:else if fire && canFire}
    <Button
      variant="outline"
      size="xs"
      disabled={fireNow.isPending}
      onclick={() => {
        enterProject();
        fireNow.mutate(fire.triggerId);
      }}
    >
      <PlayIcon aria-hidden="true" />
      {t(widgetMessages.fireNow)}
    </Button>
  {:else if item.runner && link}
    <Button variant="outline" size="xs" href={link.href}>
      {t(attentionMessages.runner)}
    </Button>
  {/if}
</div>
