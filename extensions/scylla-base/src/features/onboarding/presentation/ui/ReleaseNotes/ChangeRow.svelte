<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { MarkedText } from '@shared/presentation/ui';
  import { CHANGE_BADGES } from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
  import type { ReleaseChange } from '@base/features/onboarding/presentation/release-notes.ts';

  interface Props {
    change: ReleaseChange;
    words: readonly string[];
  }

  let { change, words }: Props = $props();

  const badge = $derived(CHANGE_BADGES[change.kind]);
</script>

<!-- On a narrow screen the badge goes above the text. -->
<div
  class="flex flex-col items-start gap-1 py-1 @md/article:flex-row @md/article:items-center @md/article:gap-3"
>
  <span class="flex w-22 shrink-0">
    <Badge variant={badge.variant}>{t(badge.label)}</Badge>
  </span>
  <span class="min-w-0 text-sm text-foreground"><MarkedText text={t(change.text)} {words} /></span>
</div>
