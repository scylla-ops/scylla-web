<script lang="ts">
  import BlocksIcon from '@lucide/svelte/icons/blocks';
  import BotIcon from '@lucide/svelte/icons/bot';
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import { userIdentityMessages } from '@shared/presentation/messages/user-identity.messages.ts';
  import {
    identityKindLabel,
    type IdentityKind,
    type UserIdentityProfile,
  } from '@shared/presentation/presenters/user-identity.presenter.ts';

  interface Props {
    profile: UserIdentityProfile;
    kind?: IdentityKind;
    /** The person who reads the page. */
    self?: boolean;
  }

  let { profile, kind = 'person', self = false }: Props = $props();
</script>

<!-- Beside the name of an actor that is the title of its page: "You", its kind, or its handle. -->
{#if kind === 'person' && self}
  <Badge size="md">{t(userIdentityMessages.you)}</Badge>
{:else if kind !== 'person'}
  <Badge variant="secondary" size="md">
    {#if kind === 'runner'}<BotIcon />{:else}<BlocksIcon />{/if}
    {identityKindLabel(kind)}
  </Badge>
{:else if profile.username}
  <Badge variant="secondary" size="md" class="max-w-full"><span class="-my-px truncate py-px" data-hint={profile.username}>@{profile.username}</span></Badge>
{/if}
