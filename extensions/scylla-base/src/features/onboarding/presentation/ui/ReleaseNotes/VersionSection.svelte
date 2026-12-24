<script lang="ts">
  import { enter, fold, unfold } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { HighlightCard } from '@shared/presentation/ui';
  import { highlightAction } from '@base/features/onboarding/presentation/highlight-target.ts';
  import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';
  import {
    isWideCard,
    versionAnchor,
    type VersionView,
  } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
  import ChangeRow from './ChangeRow.svelte';
  import VersionHeader from './VersionHeader.svelte';

  interface Props {
    version: VersionView;
    latest: boolean;
    href: string;
    words: readonly string[];
    /** A search or a kind of change hides lines: the count says how many show. */
    filtered: boolean;
  }

  let { version, latest, href, words, filtered }: Props = $props();

  const count = $derived(version.highlights.length);
</script>

<section
  id={versionAnchor(version.note.version)}
  data-section
  class="flex scroll-mt-8 max-md:scroll-mt-2 flex-col gap-6"
>
  <VersionHeader note={version.note} {latest} {href} {words} />

  {#if count > 0}
    <ul class="grid grid-cols-1 gap-3 @2xl/article:grid-cols-2" in:unfold out:fold>
      {#each version.highlights as highlight, index (highlight.id)}
        {@const open = highlight.cta && highlightAction(highlight.cta.target)}
        <li class={['flex', isWideCard(index, count) && '@2xl/article:col-span-2']} in:enter>
          <HighlightCard
            class="flex-1"
            level={4}
            icon={highlight.icon}
            title={t(highlight.title)}
            description={t(highlight.description)}
            link={highlight.cta && open ? { label: t(highlight.cta.label), open } : undefined}
            {words}
          />
        </li>
      {/each}
    </ul>
  {/if}

  {#if version.shown > 0}
    <div class="flex flex-col gap-4" in:unfold out:fold>
      <p class="flex items-center gap-1.5 text-sm">
        <span class="font-medium text-foreground">{t(m.details)}</span>
        <span class="text-muted-foreground">
          · {t(filtered ? m.matchCount(version.shown, version.total) : m.changeCount(version.total))}
        </span>
      </p>
      {#each version.groups as group (group.area.id)}
        <div class="flex flex-col gap-1" in:unfold out:fold>
          <p class="text-xs font-medium text-muted-foreground">{t(group.area)}</p>
          <ul class="flex flex-col">
            {#each group.changes as change (change.text.id)}
              <li in:unfold out:fold><ChangeRow {change} {words} /></li>
            {/each}
          </ul>
        </div>
      {/each}
    </div>
  {/if}
</section>
