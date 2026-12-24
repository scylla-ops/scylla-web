<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { versionBadgeMessages } from '@shared/presentation/messages/version-badge.messages.ts';

  interface Props {
    number: number;
    /** Filled: the latest version, or the one that the reader links. */
    filled?: boolean;
  }

  let { number, filled = false }: Props = $props();
</script>

<Badge variant={filled ? 'default' : 'outline'}>
  {t(versionBadgeMessages.version(number))}
</Badge>
