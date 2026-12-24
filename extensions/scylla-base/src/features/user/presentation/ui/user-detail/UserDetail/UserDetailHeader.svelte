<script lang="ts">
  import { CopyableText, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Badge, Skeleton } from '@scylla/ui/primitives';
  import { IdentityAvatar, userName } from '@shared/presentation/ui';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import UserStatusBadge from '@base/features/user/presentation/ui/components/UserStatusBadge.svelte';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  interface Props {
    /** Absent: the user loads, or it did not load. */
    user?: UserEntity;
    loading?: boolean;
  }

  let { user, loading = false }: Props = $props();
</script>

{#snippet avatar()}
  {#if loading}
    <Skeleton class="size-12 rounded-full" />
  {:else if user}
    <IdentityAvatar profile={user} size={48} />
  {/if}
{/snippet}

{#snippet badges()}
  {#if user}
    {#if user.username}<Badge variant="outline" class="max-w-full"><span class="-my-px truncate py-px" data-hint={user.username}>@{user.username}</span></Badge>{/if}
    <UserStatusBadge isActive={user.isActive} />
  {/if}
{/snippet}

{#snippet facts()}
  {#if user}
    <dl class="flex flex-wrap items-center gap-x-6 gap-y-1">
      {#if user.email}
        <div class="max-w-full min-w-0">
          <dt class="sr-only">{t(userMessages.email)}</dt>
          <dd class="truncate" data-hint={user.email}>{user.email}</dd>
        </div>
      {/if}
      <div>
        <dt class="sr-only">{t(userMessages.createdAt)}</dt>
        <dd>{t(userMessages.createdOn(formatDay(user.createdAt)))}</dd>
      </div>
      <div class="flex min-w-0 items-center gap-2">
        <dt>{t(userMessages.userId)}</dt>
        <dd class="min-w-0">
          <CopyableText value={user.id} copyLabel={t(userMessages.copyUserId)} />
        </dd>
      </div>
    </dl>
  {:else}
    <!-- The copy button of the id gives the line its height. -->
    <div aria-hidden="true" class="flex h-8 items-center">
      <Skeleton class="h-4 w-96 max-w-full" />
    </div>
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={user ? userName(user) : t(userMessages.user)}
  leading={avatar}
  {badges}
  meta={user || loading ? facts : undefined}
/>
