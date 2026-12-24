<script lang="ts">
  import FolderIcon from '@lucide/svelte/icons/folder';
  import { can, Permission } from '@platform/authz';
  import { activeWorkspaceSlug, contextStore, currentSearch } from '@platform/context';
  import { toRune } from '@scylla/ui/stores';
  import { PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { ProviderMark } from '@shared/presentation/ui';
  import { projectMessages as messages } from '@base/features/project/presentation/messages/project.messages.ts';
  import {
    newProjectGroupIn,
    withNewProjectGroup,
  } from '@base/features/project/presentation/presenters/new-project.presenter.ts';
  import ProjectKindCard from './ProjectKindCard.svelte';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const base = $derived(`/${context().workspace.slug ?? activeWorkspaceSlug() ?? ''}/projects/new`);
  const canLink = $derived(can(Permission.MANAGE_REPOSITORY_LINK, { workspaceId }));
  // The group of the button that opened the page goes to the next step.
  const groupId = newProjectGroupIn(currentSearch());
</script>

<PageFrame width="column">
  <PageHeader title={t(messages.newProject)} description={t(messages.newProjectDescription)} />

  <div class="@container">
  <div class="flex flex-col gap-4 @lg:flex-row">
    <ProjectKindCard
      href={withNewProjectGroup(`${base}/regular`, groupId)}
      title={t(messages.regularTitle)}
      body={t(messages.regularBody)}
      action={t(messages.regularAction)}
      tour="regular-project"
    >
      {#snippet icon()}
        <FolderIcon class="size-6" />
      {/snippet}
    </ProjectKindCard>
    <ProjectKindCard
      href={withNewProjectGroup(`${base}/github`, groupId)}
      title={t(messages.githubTitle)}
      body={t(messages.githubBody)}
      action={t(messages.githubAction)}
      allowed={canLink}
      deniedReason={t(messages.cannotLink)}
    >
      {#snippet icon()}
        <ProviderMark kind="github" class="size-5" />
      {/snippet}
    </ProjectKindCard>
  </div>
  </div>
</PageFrame>
