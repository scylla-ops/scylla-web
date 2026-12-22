<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';
  import {
    releaseDate,
    type VersionView,
  } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
  import { releaseLine } from '@base/features/onboarding/presentation/release-notes.ts';

  interface Props {
    versions: readonly VersionView[];
    /** The version that the reader is in. */
    active: string | null;
    searching: boolean;
    href: (version: string) => string;
    onJump: (version: string) => void;
  }

  let { versions, active, searching, href, onJump }: Props = $props();

  const activeIndex = $derived(versions.findIndex(item => item.note.version === active));
  const latest = $derived(versions[0]?.note.version);
  const line = $derived(releaseLine(latest ?? ''));
  const lineCount = $derived(
    versions.filter(item => releaseLine(item.note.version) === line).length,
  );
</script>

<!-- The versions of the page: the marker follows the scroll, a hidden version is greyed out. In a
     window that is too short for the list, the list scrolls on its own. -->
<nav
  aria-label={t(m.versions)}
  class="sticky top-7 -m-1 flex max-h-[calc(100svh-10rem)] flex-col gap-3 overflow-y-auto p-1"
>
  <p class="text-xs font-medium text-muted-foreground">{t(m.versions)}</p>
  <ul class="relative flex flex-col border-l border-border">
    {#if activeIndex >= 0}
      <!-- Each row is 2rem high: the marker slides to the row of the active version. -->
      <span
        class="pointer-events-none absolute top-0 -left-px h-8 w-0.5 rounded-full bg-primary transition-transform duration-150 ease-out motion-reduce:transition-none"
        style:transform={`translateY(${activeIndex * 2}rem)`}
        aria-hidden="true"
      ></span>
    {/if}
    {#each versions as item (item.note.version)}
      {@const version = item.note.version}
      {@const current = version === active}
      {@const hidden = item.results === 0}
      <li>
        <a
          href={href(version)}
          aria-current={current ? 'location' : undefined}
          aria-disabled={hidden || undefined}
          tabindex={hidden ? -1 : undefined}
          class={[
            'flex h-8 items-center gap-2 rounded-r-md py-1.5 pr-2 pl-3 text-sm outline-hidden transition-[color,opacity] duration-150 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
            current ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
            hidden && 'pointer-events-none opacity-50',
          ]}
          onclick={event => {
            // Ctrl, Cmd, Shift or Alt: the browser opens the link (a new tab, a new window).
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
              return;
            event.preventDefault();
            if (!hidden) onJump(version);
          }}
        >
          <span class="tabular-nums">{version}</span>
          {#if version === latest}
            <Badge>{t(m.latest)}</Badge>
          {/if}
          <span class="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
            {#if hidden}
              —
            {:else if searching}
              {t(m.versionResults(item.results))}
            {:else}
              {releaseDate(item.note.date, 'short')}
            {/if}
          </span>
        </a>
      </li>
    {/each}
  </ul>
  <p class="text-xs text-muted-foreground">
    {t(m.versionCount(line, lineCount))}
  </p>
</nav>
