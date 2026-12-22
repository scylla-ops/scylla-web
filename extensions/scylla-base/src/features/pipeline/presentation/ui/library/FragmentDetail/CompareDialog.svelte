<script lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { versionDiff } from '@base/features/pipeline/domain/structs/version-diff.struct.ts';
  import { communityMessages } from '@base/features/pipeline/presentation/messages/community.messages.ts';
  import VersionChanges from './VersionChanges.svelte';
  import type { FragmentDetail } from './fragment-detail.state.svelte.ts';

  let { detail }: { detail: FragmentDetail } = $props();

  const comparison = $derived(detail.comparison.shown);
  const changes = $derived(
    comparison ? versionDiff(comparison.from.version, comparison.to.version) : [],
  );
</script>

<ScyllaDialog
  open={detail.comparison.current !== null}
  onOpenChange={open => {
    if (!open) detail.comparison.close();
  }}
  title={comparison
    ? t(communityMessages.compareTitle(detail.fragment?.name ?? '', comparison.from.label, comparison.to.label))
    : ''}
  description={t(communityMessages.compareDescription)}
>
  <VersionChanges {changes} notes={comparison?.to.version.changes} />
  <DialogFooter>
    <Button variant="outline" data-dialog-dismiss onclick={detail.comparison.close}>
      {t(communityMessages.close)}
    </Button>
  </DialogFooter>
</ScyllaDialog>
