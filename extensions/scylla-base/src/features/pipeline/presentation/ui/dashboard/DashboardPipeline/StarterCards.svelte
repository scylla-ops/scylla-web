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
<div class="flex w-full max-w-2xl flex-col items-center gap-3 pt-3">
  <p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
    {t(m.orStartFrom)}
  </p>
  <ul class="grid w-full gap-3 sm:grid-cols-3">
    {#each STARTER_VIEWS as starter (starter.id)}
      <li class="flex">
        <a
          href={`${scyllaHref.project(projectId)}/create?starter=${starter.id}`}
          data-starter={starter.id}
          class="flex w-full flex-col items-center justify-center gap-2 rounded-lg border bg-card p-4 text-center transition-colors hover:border-primary/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span
            class="flex size-9 items-center justify-center rounded-full bg-muted text-primary"
            aria-hidden="true"
          >
            <starter.icon class="size-4" />
          </span>
          <span class="text-sm font-medium">{t(starter.title)}</span>
          <span class="text-xs text-muted-foreground">{t(starter.description)}</span>
        </a>
      </li>
    {/each}
  </ul>
</div>
