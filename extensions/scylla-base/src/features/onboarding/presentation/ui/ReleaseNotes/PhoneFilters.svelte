<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Select, SelectContent, SelectItem, SelectTrigger } from '@scylla/ui/primitives';
  import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';
  import {
    KIND_FILTERS,
    KIND_LABELS,
    kindFilterOf,
    versionLabel,
    type KindFilter,
    type ReleaseNotesView,
  } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';

  interface Props {
    view: ReleaseNotesView;
    kind: KindFilter;
    active: string | null;
    searching: boolean;
    onJump: (version: string) => void;
    onFilter: (kind: KindFilter) => void;
  }

  let { view, kind, active, searching, onJump, onFilter }: Props = $props();

  const latest = $derived(view.versions[0]?.note.version);

  const label = (version: string) => {
    const item = view.versions.find(other => other.note.version === version);
    return item ? versionLabel(item, { latest: version === latest, searching }) : '';
  };
</script>

<!-- Below the search on a narrow screen: the index of the versions and the kind of change. At
     375 px, "Go to: 0.7.5 · Latest" and the longest kind with its count both fit. -->
<div class="grid grid-cols-[minmax(0,6fr)_minmax(0,5fr)] gap-2">
  <Select type="single" value={active ?? undefined} onValueChange={onJump}>
    <SelectTrigger class="w-full min-w-0 px-2.5" aria-label={t(m.jumpTo)}>
      <span class="truncate">
        {active ? t(m.jumpToValue(label(active))) : t(m.jumpTo)}
      </span>
    </SelectTrigger>
    <SelectContent>
      {#each view.versions as item (item.note.version)}
        <SelectItem
          value={item.note.version}
          label={label(item.note.version)}
          disabled={item.results === 0}
        >
          {label(item.note.version)}
        </SelectItem>
      {/each}
    </SelectContent>
  </Select>
  <Select type="single" value={kind} onValueChange={value => onFilter(kindFilterOf(value))}>
    <SelectTrigger class="w-full min-w-0 px-2.5" aria-label={t(m.kindFilter)}>
      <span class="flex min-w-0 items-center gap-1.5">
        <span class="truncate">{t(KIND_LABELS[kind])}</span>
        <span class="font-mono text-xs text-muted-foreground">{view.counts[kind]}</span>
      </span>
    </SelectTrigger>
    <SelectContent>
      {#each KIND_FILTERS as option (option)}
        <SelectItem value={option} label={t(KIND_LABELS[option])}>
          <span class="flex flex-1 items-center gap-1.5">
            {t(KIND_LABELS[option])}
            <span class="font-mono text-xs text-muted-foreground">{view.counts[option]}</span>
          </span>
        </SelectItem>
      {/each}
    </SelectContent>
  </Select>
</div>
