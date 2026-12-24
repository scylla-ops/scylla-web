<script lang="ts">
  import { PageHeader, ScyllaDialog } from '@scylla/ui';
  import { Badge, Skeleton, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { IdentityAvatar, userName } from '@shared/presentation/ui';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import { avatarMessages } from '../../../messages/avatar.messages.ts';
  import { userMessages } from '../../../messages/user.messages.ts';
  import UserAvatarEditor from '../../components/UserAvatarCard/UserAvatarEditor.svelte';

  interface Props {
    /** Absent: the account loads, or it did not load. */
    user?: UserEntity;
    loading?: boolean;
    /** The role of the first system grant. */
    systemRole?: string;
  }

  let { user, loading = false, systemRole }: Props = $props();

  let editing = $state(false);
</script>

<!-- A click on the avatar changes the photo or the color of the initials, as the Profile card. -->
{#snippet avatar()}
  {#if loading}
    <Skeleton class="size-12 rounded-full" />
  {:else if user}
    <Tooltip>
      <TooltipTrigger
        aria-label={t(avatarMessages.changePhoto)}
        class="flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-80"
        onclick={() => (editing = true)}
      >
        <IdentityAvatar profile={user} self size={48} />
      </TooltipTrigger>
      <TooltipContent side="top">{t(avatarMessages.changePhoto)}</TooltipContent>
    </Tooltip>
  {/if}
{/snippet}

{#snippet badges()}
  {#if user?.username}
    <Badge variant="outline" class="max-w-full"><span class="-my-px truncate py-px" data-hint={user.username}>@{user.username}</span></Badge>
  {/if}
  {#if systemRole}
    <Badge variant="secondary">{systemRole}</Badge>
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={user ? userName(user) : t(userMessages.account)}
  leading={avatar}
  {badges}
  description={user?.email}
/>

{#if user}
  <ScyllaDialog
    open={editing}
    onOpenChange={open => (editing = open)}
    title={t(avatarMessages.title)}
    description={t(avatarMessages.description)}
  >
    <!-- Each change applies at once, as in the card: the dialog needs no save. -->
    <UserAvatarEditor {user} />
  </ScyllaDialog>
{/if}
