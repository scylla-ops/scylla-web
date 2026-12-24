<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import {
    LEGAL_DOCUMENT_KINDS,
    legalDocumentOf,
    legalMutations,
    legalQueries,
    type UpdateLegalSettingsInput,
  } from '@platform/legal';
  import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
  import { ErrorState, ListSkeleton, PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { legalSettingsMessages as messages } from '@base/features/legal/presentation/messages/legal-settings.messages.ts';
  import { errorTextOf, isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import ConsentBannerCard from './ConsentBannerCard.svelte';
  import DocumentRow from './DocumentRow.svelte';
  import LegalSection from './LegalSection.svelte';
  import OperatorCard from './OperatorCard.svelte';
  import PrivacyContactCard from './PrivacyContactCard.svelte';

  const info = createQuery(() => legalQueries.info());
  const retrying = $derived(isRetrying(info));
  const update = createMutation(() => legalMutations.update());

  const disabled = $derived(!can(Permission.MANAGE_INSTANCE_SETTINGS));
  /** The card of the running call: only its button shows the wait. */
  let savingPart = $state('');
  const saves = (part: string) => update.isPending && savingPart === part;
  /** The other cards wait for the running call: their Save is off, and not active with no effect. */
  const waits = (part: string) => update.isPending && savingPart !== part;

  /** One call at a time: the callback of a second one would take the place of the first. */
  const save = (part: string, input: UpdateLegalSettingsInput, saved: () => void) => {
    if (update.isPending) return;
    savingPart = part;
    update.mutate(input, { onSuccess: saved });
  };
</script>

<PageFrame width="column">
  <PageHeader title={t(messages.title)} description={t(messages.description)} />

  <div class="flex flex-col gap-4">
    <!-- The cards hold text that is not saved: a refresh that fails keeps them. -->
    {#if isLoadFailed(info)}
      <ErrorState message={errorTextOf(info.error)} onRetry={() => void info.refetch()} {retrying} />
    {:else if !info.data}
      <ListSkeleton rows={3} rowClass="h-40 w-full rounded-xl" />
    {:else}
      <OperatorCard
        operator={info.data.operator}
        {disabled}
        saving={saves('operator')}
        waiting={waits('operator')}
        onSave={(operator, saved) => save('operator', { operator }, saved)}
      />
      <LegalSection title={t(messages.documentsTitle)} description={t(messages.documentsDescription)}>
        <ul class="flex flex-col gap-3">
          {#each LEGAL_DOCUMENT_KINDS as kind (kind)}
            <DocumentRow
              {kind}
              document={legalDocumentOf(info.data, kind)}
              {disabled}
              saving={saves(kind)}
              waiting={waits(kind)}
              onSave={(change, saved) => save(kind, { documents: [change] }, saved)}
            />
          {/each}
        </ul>
      </LegalSection>
      <PrivacyContactCard
        contact={info.data.privacyContact}
        {disabled}
        saving={saves('privacy')}
        waiting={waits('privacy')}
        onSave={(privacyContact, saved) => save('privacy', { privacyContact }, saved)}
      />
      <ConsentBannerCard />
    {/if}
  </div>
</PageFrame>
