<script lang="ts">
  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import UnplugIcon from '@lucide/svelte/icons/unplug';
  import { DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { RowActions } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import type { VcsConnectionEntity } from '@base/features/integrations/domain/entities/vcs-connection.entity.ts';
  import { integrationsMessages as messages } from '@base/features/integrations/presentation/messages/integrations.messages.ts';

  interface Props {
    connection: VcsConnectionEntity;
    /** Absent: the user may not change the connections. */
    onReplaceToken?: () => void;
    onDisconnect?: () => void;
  }

  let { connection, onReplaceToken, onDisconnect }: Props = $props();

  const github = $derived(connection.provider === 'github');
  const canReplaceToken = $derived(!github && !!onReplaceToken);
  const hasPlainItem = $derived(!!connection.settingsUrl || canReplaceToken);
</script>

<RowActions name={connection.account} menu={hasPlainItem || !!onDisconnect} menuClass="w-52">
  {#if connection.settingsUrl}
    <DropdownMenuItem>
      {#snippet child({ props })}
        <a {...props} href={connection.settingsUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLinkIcon class="size-4" aria-hidden="true" />
          {t(github ? messages.configureOnGitHub : messages.openOnGitLab)}
        </a>
      {/snippet}
    </DropdownMenuItem>
  {/if}
  {#if canReplaceToken}
    <DropdownMenuItem onSelect={onReplaceToken}>
      <KeyRoundIcon class="size-4" aria-hidden="true" />
      {t(messages.replaceToken)}
    </DropdownMenuItem>
  {/if}
  {#if onDisconnect}
    {#if hasPlainItem}
      <DropdownMenuSeparator />
    {/if}
    <DropdownMenuItem variant="destructive" onSelect={onDisconnect}>
      <UnplugIcon class="size-4" aria-hidden="true" />
      {t(messages.disconnect)}
    </DropdownMenuItem>
  {/if}
</RowActions>
