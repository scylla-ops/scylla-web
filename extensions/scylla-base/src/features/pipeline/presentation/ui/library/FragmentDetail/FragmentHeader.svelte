<script lang="ts">
  import GitForkIcon from '@lucide/svelte/icons/git-fork';
  import GlobeIcon from '@lucide/svelte/icons/globe';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { scyllaNavigate } from '@platform/context';
  import { PageAction, PageHeader } from '@scylla/ui';
  import { Button, Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { latestVersion } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import {
    publicName,
  } from '@base/features/pipeline/domain/structs/fragment-publication.struct.ts';
  import { communityMessages } from '@base/features/pipeline/presentation/messages/community.messages.ts';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import { sourceReference } from '@base/features/pipeline/presentation/presenters/fragment-community.presenter.ts';
  import { FragmentIcon } from '@shared/presentation/ui';
  import FavoriteButton from '../FavoriteButton.svelte';
  import { VersionBadge } from '@shared/presentation/ui';
  import type { FragmentDetail } from './fragment-detail.state.svelte.ts';

  interface Props {
    detail: FragmentDetail;
  }

  let { detail }: Props = $props();

  // With no version, the page shows its error state: the header has no fragment.
  const latest = $derived(detail.fragment && latestVersion(detail.fragment));
  const fragment = $derived(latest && detail.fragment);
  const loading = $derived(!detail.fragment && !detail.failure);
  const source = $derived(fragment?.source);
  // A public fragment has its own page; a fork that is not public points to its publisher.
  const packageId = $derived(
    fragment?.publication?.packageId ?? source?.package.packageId ?? null,
  );

  const badge = $derived.by(() => {
    if (!fragment) return undefined;
    if (source?.kind === 'linked') return communityMessages.linkedBadge(source.package.publisher);
    if (source?.kind === 'forked') return communityMessages.forkBadge(sourceReference(fragment), source.baseVersion);
    if (fragment.publication) return communityMessages.publicBadge(publicName(detail.scope, fragment.publication.name));
    return communityMessages.organizationBadge;
  });
  const description = $derived.by(() => {
    if (!fragment) return undefined;
    const byline =
      source?.kind === 'linked'
        ? communityMessages.linkedToSubtitle(source.package.publisher)
        : libraryMessages.byAuthor(fragment.author.name);
    return [fragment.description, t(byline)].filter(Boolean).join(' · ');
  });
</script>

{#snippet leading()}
  {#if loading}
    <Skeleton class="size-12 rounded-xl" />
  {:else if fragment}
    <FragmentIcon forked={source?.kind === 'forked'} class="size-12 [&>svg]:size-6" />
  {/if}
{/snippet}

{#snippet badges()}
  {#if latest && badge}
    <VersionBadge number={latest.number} filled />
    <span
      class="max-w-full truncate rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      title={t(badge)}
    >
      {t(badge)}
    </span>
  {/if}
{/snippet}

{#snippet secondary()}
  {#if loading}
    <!-- On a narrow header, this row keeps the parts under it in their place. -->
    <Skeleton class="h-8 w-24" />
    <Skeleton class="h-8 w-48" />
  {:else if fragment && latest}
    {#if source?.kind !== 'linked'}
      <FavoriteButton {fragment} labelled />
    {/if}
    {#if packageId}
      <Button
        variant="outline"
        onclick={() => scyllaNavigate.goToWorkspaceRoute(`marketplace/${packageId}`)}
      >
        <GlobeIcon class="size-4" />
        {t(communityMessages.viewOnMarketplace)}
      </Button>
    {:else if detail.canPublishToMarketplace}
      <Button variant="outline" onclick={() => detail.publishing.open(latest.number)}>
        <GlobeIcon class="size-4" />
        {t(communityMessages.publishToMarketplace)}
      </Button>
    {/if}
    {#if source?.kind === 'linked' && detail.canDecideUpstream}
      <Button variant="outline" disabled={detail.busy} onclick={() => detail.detach()}>
        <GitForkIcon class="size-4" />
        {t(communityMessages.detachAsFork)}
      </Button>
    {/if}
  {/if}
{/snippet}

{#snippet use()}
  {#if fragment}
    <PageAction
      icon={PlusIcon}
      label={t(communityMessages.useInPipeline)}
      onclick={() => detail.picker.open('use')}
    />
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={fragment?.name ?? t(libraryMessages.fragment)}
  {leading}
  {badges}
  {description}
  {secondary}
  pinned={use}
/>
