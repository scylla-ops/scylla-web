<script lang="ts">
  import BotIcon from '@lucide/svelte/icons/bot';
  import PlugIcon from '@lucide/svelte/icons/plug';
  import { ChartDot } from '@scylla/ui';
  import { cn } from '@scylla/ui/utils';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import type {
    ActivityLine,
    ActivityLook,
  } from '@base/features/dashboard/presentation/presenters/activity.presenter.ts';
  import { clockIn } from '@base/features/dashboard/presentation/presenters/zoned-day.presenter.ts';
  import type { LinkTarget } from '../widget-navigation.ts';
  import WidgetLink from '../parts/WidgetLink.svelte';

  interface Props {
    line: ActivityLine;
    /** The avatar of the actor, when the dashboard knows it. */
    look?: ActivityLook;
    /** The page of the subject of the event. */
    link: LinkTarget | null;
    timeZone: string;
    /** M and L: the job id and a longer detail. */
    wide?: boolean;
  }

  let { line, look, link, timeZone, wide = false }: Props = $props();

  /** S has no room for the name and the action of a person: the avatar gives the person. */
  const actionFirst = $derived(!wide && line.mark.kind === 'person' && !!line.detail);
</script>

<li class="flex h-[22px] min-w-0 items-center gap-2">
  <span class="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
    {#if look}
      <IdentityAvatar
        profile={look.profile}
        kind={look.kind}
        self={look.self}
        online={line.mark.kind === 'runner' && line.mark.online}
        size={16}
      />
    {:else if line.mark.kind === 'dot'}
      <span class="flex size-4 items-center justify-center rounded-full bg-muted"><ChartDot tone={line.mark.tone} /></span>
    {:else if line.mark.kind === 'person'}
      <span class="flex size-4 items-center justify-center rounded-full bg-muted text-2xs font-medium text-muted-foreground">{line.mark.initial}</span>
    {:else if line.mark.kind === 'runner'}
      <span class={cn('flex size-4 items-center justify-center rounded-[4px]', line.mark.online ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
        <BotIcon class="size-3" />
      </span>
    {:else}
      <span class="flex size-4 items-center justify-center rounded-[4px] bg-muted text-muted-foreground"><PlugIcon class="size-3" /></span>
    {/if}
  </span>
  {#if actionFirst}
    <WidgetLink {link} class="truncate text-xs"><span class="sr-only">{line.title}</span> {line.detail}</WidgetLink>
  {:else}
    <WidgetLink {link} class={cn('truncate text-sm font-medium', wide ? 'shrink-0' : 'max-w-[50%] shrink-0 @max-3xl:max-w-none @max-3xl:shrink')}>{line.title}</WidgetLink>
    {#if wide && line.job}<span class="shrink-0 font-mono text-xs text-muted-foreground">{line.job}</span>{/if}
    <span class={cn('truncate text-xs text-muted-foreground', !wide && '@max-3xl:hidden')}>{line.detail}</span>
  {/if}
  <span class="ml-auto shrink-0 pl-2 font-mono text-xs text-muted-foreground tabular-nums">{clockIn(new Date(line.at), timeZone)}</span>
</li>
