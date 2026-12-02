<script lang="ts">
  import { ShareLinkButton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { MarkedText } from '@shared/presentation/ui';
  import { releaseNotesMessages as m } from '@base/features/onboarding/presentation/messages/release-notes.messages.ts';
  import { releaseDate } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
  import type { ReleaseNote } from '@base/features/onboarding/presentation/release-notes.ts';

  interface Props {
    note: ReleaseNote;
    latest: boolean;
    /** The address of the version, for its copy button. */
    href: string;
    words: readonly string[];
  }

  let { note, latest, href, words }: Props = $props();
</script>

<header class="relative isolate flex flex-col gap-1.5">
  <!-- The highlight of a version that a link opens: `revealVersion` fades it. It stays in the
       padding of the frame (8 px on a phone), so the page does not scroll sideways. -->
  <span
    data-part="version-flash"
    class="pointer-events-none absolute -inset-x-2 -inset-y-3 -z-10 rounded-xl bg-primary/10 opacity-0 md:-inset-x-3"
    aria-hidden="true"
  ></span>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
    <h2 class="text-xl">{note.version}</h2>
    {#if latest}
      <Badge>{t(m.latestVersion)}</Badge>
    {/if}
    {#if note.major}
      <Badge variant="outline">{t(m.majorVersion)}</Badge>
    {/if}
    <!-- On a narrow screen the date and the link go under the version. -->
    <span class="flex basis-full items-center gap-1 @md/article:ml-auto @md/article:basis-auto">
      <time datetime={note.date} class="text-sm text-muted-foreground">
        {releaseDate(note.date, 'long')}
      </time>
      <ShareLinkButton
        url={() => new URL(href, window.location.origin).href}
        variant="ghost"
        labels={{
          copy: t(m.copyVersionLink(note.version)),
          share: t(m.shareVersionLink(note.version)),
        }}
        class="text-muted-foreground"
      />
    </span>
  </div>
  <h3 class="text-base"><MarkedText text={t(note.title)} {words} /></h3>
  <p class="text-sm text-muted-foreground"><MarkedText text={t(note.summary)} {words} /></p>
</header>
