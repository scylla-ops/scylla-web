<script lang="ts">
  import ActivityIcon from '@lucide/svelte/icons/activity';
  import { enter, exit, ListSkeleton, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { Card, CardContent, CardHeader, CardTitle } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import type { CredentialRow } from '@base/features/apps/domain/structs/app-credentials.struct.ts';
  import { credentialLabels } from '@base/features/apps/presentation/presenters/credential-labels.presenter.ts';
  import { appPageMessages as messages } from '@base/features/apps/presentation/messages/app-page.messages.ts';

  interface Props {
    /** The credential of the last use, from the credentials that loaded. */
    latest: CredentialRow | null;
    /** A part of the credentials still loads. */
    loading: boolean;
    /** A part of the credentials did not load: it can have a later use. */
    failed: boolean;
  }

  let { latest, loading, failed }: Props = $props();

  const labels = $derived(latest ? credentialLabels(latest, new Date()) : null);
</script>

<Card class="h-full">
  <CardHeader>
    <CardTitle><h2>{t(messages.activity)}</h2></CardTitle>
  </CardHeader>
  <CardContent class={MORPH_BOX_CLASS} {@attach morphHeight}>
    {#if failed}
      <p class="text-xs text-muted-foreground" in:enter out:exit>{t(messages.lastUseUnknown)}</p>
    {:else if loading}
      <div out:exit><ListSkeleton rows={1} rowClass="h-4 w-40" /></div>
    {:else if latest && labels}
      <div class="flex flex-col gap-2 text-sm" in:enter out:exit>
        <p class="flex items-center gap-2">
          <ActivityIcon class="size-4" aria-hidden="true" />
          {t(messages.lastUsed(getRelativeTime(latest.lastUsedAt)))}
        </p>
        <p class="text-xs text-muted-foreground">
          {t(messages.lastUsedWith(`${labels.kind} ${labels.name}`))}
        </p>
      </div>
    {:else}
      <p class="text-xs text-muted-foreground" in:enter out:exit>{t(messages.neverUsed)}</p>
    {/if}
  </CardContent>
</Card>
