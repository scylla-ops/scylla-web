<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { projectMessages } from '@base/features/project/presentation/messages/project.messages.ts';
  import {
    DENSITY_GRIDS,
    DENSITY_SKELETONS,
    type ProjectDensity,
  } from '@base/features/project/presentation/presenters/project-density.presenter.ts';

  interface Props {
    density: ProjectDensity;
  }

  let { density }: Props = $props();

  /** A row of the widest grid. The grid cuts the cards that go to a second row. */
  const ROW_CARDS: Record<ProjectDensity, number> = {
    comfortable: 3,
    compact: 4,
    list: 1,
    tiles: 6,
  };
</script>

<!-- The sections that load: two headers, each with one row of cards. The space is that of
     `ProjectSection`: 12 px under a header, 16 px between the sections. -->
<div
  class="flex flex-col"
  role="status"
  aria-busy="true"
  aria-label={t(projectMessages.groupsLoading)}
  data-part="project-sections-skeleton"
>
  {#each [0, 1] as section (section)}
    <div class="flex flex-col gap-3 not-last:pb-4">
      <div class="flex h-8 items-center">
        <Skeleton class="h-4 w-24" />
      </div>
      <div class={cn(DENSITY_GRIDS[density], 'auto-rows-[0px] grid-rows-1 gap-y-0 overflow-hidden')}>
        {#each Array.from({ length: ROW_CARDS[density] }) as _, index (index)}
          <Skeleton class={DENSITY_SKELETONS[density]} />
        {/each}
      </div>
    </div>
  {/each}
</div>
