<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import { ScyllaDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { scyllaNavigate } from '@platform/context';
  import { HighlightCard } from '@shared/presentation/ui';
  import { highlightAction, releaseDate, type ReleaseHighlight } from '@base/features/onboarding';
  import {
    dismissRelease,
    markSeen,
    unseenRelease,
  } from '@base/shell/presentation/layout/whats-new.state.svelte.ts';
  import { layoutMessages } from '@base/shell/presentation/layout/messages/layout.messages.ts';

  const release = $derived(unseenRelease());

  /** The dialog leaves first: an action that opens a dialog or an overlay waits for its exit. */
  const EXIT_MS = 250;

  /** The link of a card: it closes the dialog, marks the highlight seen, then goes there. */
  const linkOf = (highlight: ReleaseHighlight) => {
    const cta = highlight.cta;
    const action = cta && highlightAction(cta.target);
    if (!cta || !action) return undefined;
    return {
      label: t(cta.label),
      open: () => {
        markSeen(highlight.id);
        dismissRelease();
        if (cta.target.kind === 'action') setTimeout(action, EXIT_MS);
        else action();
      },
    };
  };

  const readAll = (version: string) => {
    dismissRelease();
    scyllaNavigate.goToWorkspaceRoute(`help/changelog/${version}`);
  };
</script>

<!--
  The highlights of one version: the announced one at launch, the latest one when the user opens
  the dialog again. The release notes page has all the versions.
-->
{#if release}
  <ScyllaDialog
    open
    onOpenChange={open => {
      if (!open) dismissRelease();
    }}
    title={t(layoutMessages.whatsNew(release.version))}
    description={`${t(release.title)} · ${releaseDate(release.date, 'long')}`}
  >
    <ul class="flex flex-col gap-2">
      {#each release.highlights as highlight (highlight.id)}
        <li class="flex">
          <HighlightCard
            class="flex-1"
            icon={highlight.icon}
            title={t(highlight.title)}
            description={t(highlight.description)}
            link={linkOf(highlight)}
          />
        </li>
      {/each}
    </ul>

    <DialogFooter>
      <Button variant="outline" onclick={() => readAll(release.version)}>
        {t(layoutMessages.allReleaseNotes)}
        <ArrowRightIcon aria-hidden="true" />
      </Button>
      <Button data-dialog-dismiss onclick={dismissRelease}>{t(layoutMessages.gotIt)}</Button>
    </DialogFooter>
  </ScyllaDialog>
{/if}
