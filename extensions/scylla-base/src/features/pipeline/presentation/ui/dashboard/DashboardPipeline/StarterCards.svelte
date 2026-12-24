<script lang="ts">
  import { scyllaHref } from '@platform/context';
  import { t } from '@scylla/ui/i18n';
  import { starterMessages as m } from '@base/features/pipeline/presentation/messages/starter.messages.ts';
  import { STARTER_VIEWS } from '@base/features/pipeline/presentation/presenters/pipeline-starter.presenter.ts';

  interface Props {
    projectId: string;
  }

  let { projectId }: Props = $props();
</script>

<!-- The starters of "New pipeline", as links: a middle click opens the editor in a new tab. -->
<div class="flex w-full max-w-3xl flex-col items-center gap-3 pt-3">
  <p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
    {t(m.orStartFrom)}
  </p>
  <!-- On a wide screen each card shares 3 rows: the icons, the titles and the texts line up. -->
  <ul class="grid grid-cols-1 w-full gap-3 sm:grid-cols-3 sm:grid-rows-[auto_auto_1fr]">
    {#each STARTER_VIEWS as starter (starter.id)}
      <li class="flex sm:row-span-3 sm:grid sm:grid-rows-subgrid">
        <a
          href={`${scyllaHref.project(projectId)}/create?starter=${starter.id}`}
          data-starter={starter.id}
          class="flex w-full flex-col items-center justify-start gap-2 rounded-lg sm:row-span-3 sm:grid sm:grid-rows-subgrid sm:justify-items-center border bg-card p-4 text-center transition-colors hover:border-primary/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span
            class="flex size-9 items-center justify-center rounded-full bg-muted text-primary"
            aria-hidden="true"
          >
            <starter.icon class="size-4" />
          </span>
          <span class="text-sm font-medium sm:self-start">{t(starter.title)}</span>
          <span class="text-xs text-muted-foreground">{t(starter.description)}</span>
        </a>
      </li>
    {/each}
  </ul>
</div>
