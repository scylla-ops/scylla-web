<script lang="ts">
  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
  import {
    createFieldErrors,
    enter,
    ErrorState,
    FieldMessage,
    ListSkeleton,
    SubmitButton,
  } from '@scylla/ui';
  import { Button, buttonVariants, DialogFooter, Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { integrationsMessages } from '@base/features/integrations/presentation/messages/integrations.messages.ts';
  import { repositoryMessages as messages } from '@base/features/integrations/presentation/messages/repository.messages.ts';
  import { integrationsUrl } from '@base/features/integrations/presentation/presenters/integrations-url.presenter.ts';
  import RepositoryOptions from '../RepositoryOptions.svelte';
  import RepositorySearch from '../RepositorySearch.svelte';
  import { createLinkRepository } from './link-repository.state.svelte.ts';

  interface Props {
    projectId: string;
    workspaceId: string;
    workspaceSlug: string;
    canViewIntegrations: boolean;
    onClose: () => void;
  }

  let { projectId, workspaceId, workspaceSlug, canViewIntegrations, onClose }: Props = $props();

  const form = createLinkRepository({
    projectId: () => projectId,
    workspaceId: () => workspaceId,
    onLinked: () => onClose(),
  });

  const picker = form.picker;
  const id = $props.id();
  let element = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    repository: !picker.selected && messages.chooseRepository,
  }));
  const error = $derived(form.error ?? errors.errorOf('repository'));

  const github = $derived(picker.connection?.provider === 'github');
</script>

<form
  bind:this={element}
  class="flex flex-1 flex-col gap-4"
  novalidate
  onsubmit={event => {
    event.preventDefault();
    if (picker.connection && !form.linking && errors.check(element)) form.submit();
  }}
>
  {#if picker.connectionsFailed}
    <!-- In the center of the free room, as the text with no connection. -->
    <div class="flex flex-1 flex-col justify-center">
      <ErrorState
        size="compact"
        title={t(messages.connectionsLoadFailed)}
        onRetry={picker.retryConnections}
        retrying={picker.retryingConnections}
        class="rounded-lg border"
      />
    </div>
  {:else if !picker.loadingConnections && !picker.connection}
    <div in:enter class="flex flex-1 flex-col justify-center">
      <div class="flex flex-col items-center gap-3 rounded-lg border p-6 text-center">
        <p class="max-w-sm text-sm text-muted-foreground">{t(messages.noConnection)}</p>
        {#if canViewIntegrations && workspaceSlug}
          <a href={integrationsUrl(workspaceSlug)} class={buttonVariants({ variant: 'outline' })}>
            {t(messages.openIntegrations)}
          </a>
        {/if}
      </div>
    </div>
  {:else}
    {#if picker.connection}
      <RepositorySearch {picker} />
    {:else}
      <div class="flex flex-col gap-2">
        <!-- Not a label: the select comes with the connections. -->
        <span class="text-sm leading-none font-medium">{t(messages.connection)}</span>
        <Skeleton class="h-8 w-full" />
      </div>
      <Skeleton class="h-8 w-full" />
    {/if}

    <!-- One height in each state: the list scrolls, the parts under it keep their place. -->
    <div class="h-64 rounded-lg border" data-part="repository-list">
      {#if picker.repositoriesFailed}
        <ErrorState
          size="compact"
          title={t(messages.repositoriesLoadFailed)}
          onRetry={picker.retryRepositories}
          retrying={picker.retryingRepositories}
          class="h-full justify-center py-0"
        />
      {:else if picker.loadingConnections || picker.loadingRepositories}
        <ListSkeleton rows={4} rowClass="h-[3.375rem] w-full rounded-md" class="gap-1 p-1" />
      {:else if picker.options.length === 0}
        <p
          in:enter
          role="status"
          class="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground"
        >
          {t(picker.searching ? messages.noMatch : messages.noRepository)}
        </p>
      {:else}
        <div in:enter class="h-full">
          <RepositoryOptions
            {picker}
            errorId={errors.errorOf('repository') && `${id}-error`}
            class="h-full border-0"
          />
        </div>
      {/if}
    </div>

    {#if picker.more}
      <p class="text-xs text-muted-foreground">{t(messages.moreRepositories)}</p>
    {/if}

    {#if picker.connection}
      <p in:enter class="text-xs text-muted-foreground">
        {t(github ? messages.notInListGitHub : messages.notInListGitLab)}
        {#if github && picker.connection.settingsUrl}
          <a
            href={picker.connection.settingsUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="ml-1 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
          >
            {t(integrationsMessages.configureOnGitHub)}
            <ExternalLinkIcon class="size-3" aria-hidden="true" />
          </a>
        {/if}
      </p>
    {/if}

    <FieldMessage id="{id}-error" role="alert" size="sm" message={error} />
  {/if}

  <DialogFooter>
    <Button type="button" variant="outline" data-dialog-dismiss onclick={onClose}>
      {t(messages.cancel)}
    </Button>
    <!-- Off with no connection: there is no repository to choose. -->
    <SubmitButton
      label={t(messages.link)}
      pending={form.linking}
      blocked={!picker.connection}
    />
  </DialogFooter>
</form>
