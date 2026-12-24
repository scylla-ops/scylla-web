<script lang="ts">
  import { authorizationReady, Permission, RequirePermission } from '@platform/authz';
  import { activeWorkspaceSlug, workspaceUrl } from '@platform/context';
  import { Redirect } from '@scylla/core-sdk';
  import { ErrorState, PageFrame, enter } from '@scylla/ui';
  import { userName } from '@shared/presentation/ui';
  import { t } from '@scylla/ui/i18n';
  import { createUserDetail } from './user-detail.state.svelte.ts';
  import UserDetailContent from './UserDetailContent.svelte';
  import UserDetailHeader from './UserDetailHeader.svelte';
  import UserDetailSkeleton from './UserDetailSkeleton.svelte';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import { setUserCrumbName } from '@base/features/user/presentation/user-crumb.state.svelte.ts';

  interface Props {
    userId?: string;
  }

  let { userId }: Props = $props();

  const page = createUserDetail(() => userId);
  // Read on the first render: a query result tracks only the fields that something reads, and a
  // field read for the first time later stays at its old value.
  const loading = $derived(page.isLoading || page.resolvingSelf);
  // The name of the user is its crumb in the trail of the top bar.
  $effect(() => {
    setUserCrumbName(page.user ? userName(page.user) || undefined : undefined);
    return () => setUserCrumbName(undefined);
  });
  // The account of the session, in the frame of the active workspace when there is one.
  const slug = activeWorkspaceSlug();
  const accountUrl = slug ? workspaceUrl(slug, 'account') : '/account';
</script>

{#if page.isSelf}
  <!-- From `/admin/users/<id>`: a link to the own settings. -->
  <Redirect to={accountUrl} />
{:else}
  <PageFrame width="column">
    <!-- The header also loads while the permissions do (the read of the user waits for them), and
      while the redirect of a missing user is in flight. -->
    <UserDetailHeader user={page.user} loading={loading || page.redirecting || !authorizationReady()} />
    {#if loading}
      <UserDetailSkeleton />
    {:else}
      <!--
        Gated here, not on the route: the own id must reach the redirect above without READ_USER.
        The parts fade in from this box: the blocks of `RequirePermission` start with it, so the
        enter motion of the content does not play in the same frame.
      -->
      <div class="w-full" in:enter>
        <RequirePermission permission={Permission.READ_USER}>
          {#if page.redirecting}
            <!-- The redirect of a missing user is in flight. -->
          {:else if page.isError || !page.user}
            <!-- No retry when the read gave no user: a new read gives the same answer. -->
            <ErrorState
              message={t(userMessages.userLoadError)}
              onRetry={page.isError ? page.retry : undefined}
              retrying={page.isRetrying}
            />
          {:else}
            <UserDetailContent {page} user={page.user} />
          {/if}
        </RequirePermission>
      </div>
    {/if}
  </PageFrame>
{/if}
