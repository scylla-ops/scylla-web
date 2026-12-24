<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { versionBadgeMessages } from '@shared/presentation/messages/version-badge.messages.ts';

  interface Props {
    number: number;
  }

  let { number }: Props = $props();
</script>

<Badge variant="outline">
  {t(versionBadgeMessages.version(number))}
</Badge>
