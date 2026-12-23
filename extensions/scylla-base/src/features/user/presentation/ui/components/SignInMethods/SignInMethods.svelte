<script lang="ts">
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { enter, ErrorState, exit, ListSkeleton, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { toast } from '@scylla/ui/utils';
  import { i18n } from '@lingui/core';
  import { loginQueries, providerStartUrl } from '@base/features/login';
  import { ProviderMark } from '@shared/presentation/ui';
  import { formatDate } from '@shared/utils/date-utils.ts';
  import { loadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
    myIdentityQueries,
    userMutations,
  } from '@base/features/user/presentation/user.queries.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  const methods = createQuery(() => myIdentityQueries.signInMethods());
  const providers = createQuery(() => loginQueries.signInMethods());
  const unlink = createMutation(() => userMutations.unlinkIdentity());

  // Without the list, the section says nothing about the account: no password, no link to add.
  const failure = $derived(loadFailureOf(methods, userMessages.signInMethodsLoadError));

  const apiUrl: string = import.meta.env.VITE_API_URL ?? '';
  const providerOf = (slug: string) =>
    providers.data?.providers.find(provider => provider.slug === slug);
  const nameOf = (slug: string) => providerOf(slug)?.displayName ?? slug;

  /** The providers with no identity of the user yet. */
  const linkable = $derived(
    (providers.data?.providers ?? []).filter(
      provider => !(methods.data?.identities ?? []).some(identity => identity.provider === provider.slug),
    ),
  );
  const count = $derived(
    (methods.data?.identities.length ?? 0) + (methods.data?.hasPassword ? 1 : 0),
  );
</script>

<!-- The skeleton, the error and the list take the place of each other in one box, which moves its
     height once: the sections below move once. -->
<div class={MORPH_BOX_CLASS} {@attach morphHeight}>
  {#if failure}
    <div out:exit>
      <ErrorState size="compact" title={t(userMessages.signInMethodsNotLoaded)} {...failure} />
    </div>
  {:else if !methods.data}
    <!-- The password, then one identity. -->
    <div out:exit><ListSkeleton rows={2} rowClass="h-10 w-full" /></div>
  {:else}
    <div in:enter out:exit>
      <ul
        class="flex flex-col divide-y text-sm"
        aria-label={t(userMessages.signInMethods)}
      >
        <li class="flex items-center gap-3 py-2">
          <span class="flex-1 font-medium">{t(userMessages.passwordMethod)}</span>
          {#if !methods.data.hasPassword}
            <span class="text-xs text-muted-foreground">{t(userMessages.noPassword)}</span>
          {/if}
        </li>
        {#each methods.data.identities as identity (`${identity.provider}/${identity.subject}`)}
          <li class="flex items-center gap-3 py-2">
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5 font-medium">
                <ProviderMark kind={providerOf(identity.provider)?.kind ?? ''} />
                {nameOf(identity.provider)}
              </span>
              <span class="block truncate text-xs text-muted-foreground">
                {identity.email || identity.subject} · {t(userMessages.linkedOn(formatDate(identity.linkedAt)))}
              </span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={unlink.isPending || count <= 1}
              onclick={() =>
                unlink.mutate(
                  { provider: identity.provider, subject: identity.subject },
                  { onSuccess: () => toast.success(i18n._(userMessages.identityUnlinked)) },
                )}
            >
              {t(userMessages.unlink)}
            </Button>
          </li>
        {/each}
      </ul>

      {#if linkable.length > 0}
        <div class="mt-3 flex flex-wrap gap-2" in:enter>
          {#each linkable as provider (provider.slug)}
            <Button
              variant="outline"
              size="sm"
              href={providerStartUrl(apiUrl, provider.slug, window.location.origin, window.location.pathname, {
                link: true,
              })}
              rel="external"
            >
              <ProviderMark kind={provider.kind} />
              {t(userMessages.linkProvider(provider.displayName))}
            </Button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
