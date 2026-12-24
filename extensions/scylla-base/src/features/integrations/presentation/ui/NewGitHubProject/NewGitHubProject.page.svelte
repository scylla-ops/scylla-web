<script lang="ts">
  import { activeWorkspaceSlug, contextStore, currentSearch } from '@platform/context';
  import { toRune } from '@scylla/ui/stores';
  import { PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { newProjectGroupIn, withNewProjectGroup } from '@base/features/project';
  import { newProjectMessages as messages } from '@base/features/integrations/presentation/messages/new-project.messages.ts';
  import { repositoryMessages } from '@base/features/integrations/presentation/messages/repository.messages.ts';
  import {
    connectionIdIn,
    newGitHubProjectUrl,
    repositorySettingsUrl,
  } from '@base/features/integrations/presentation/presenters/integrations-url.presenter.ts';
  import ConnectGitHubDialog from '../ConnectGitHubDialog/ConnectGitHubDialog.svelte';
  import ProjectDetails from './ProjectDetails.svelte';
  import RepositoryStep from './RepositoryStep.svelte';
  import { createNewGitHubProject } from './new-github-project.state.svelte.ts';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const slug = $derived(context().workspace.slug ?? activeWorkspaceSlug() ?? '');

  // The group of the button that opened the page stays across the steps and the GitHub install.
  const groupId = newProjectGroupIn(currentSearch());
  const page = createNewGitHubProject({
    workspaceId: () => workspaceId,
    connectionId: connectionIdIn(currentSearch()),
    groupId,
  });

  let connecting = $state(false);
</script>

{#snippet step()}{t(messages.step(page.step))}{/snippet}

<PageFrame width="column">
  <PageHeader
    title={t(page.step === 1 ? messages.pickTitle : messages.nameTitle)}
    description={t(page.step === 1 ? repositoryMessages.dialogDescription : messages.nameDescription)}
    meta={step}
  />

  {#if page.step === 1}
    <RepositoryStep
      {page}
      backHref={withNewProjectGroup(`/${slug}/projects/new`, groupId)}
      onConnect={() => (connecting = true)}
    />
  {:else}
    <ProjectDetails {page} settingsHref={repositorySettingsUrl(slug, page.projectId)} />
  {/if}
</PageFrame>

<ConnectGitHubDialog
  open={connecting}
  onOpenChange={open => (connecting = open)}
  {workspaceId}
  returnTo={slug ? withNewProjectGroup(newGitHubProjectUrl(slug), groupId) : undefined}
/>
