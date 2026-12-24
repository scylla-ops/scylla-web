<script lang="ts">
  import { FormActions, SubmitButton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import type {
    MailSettings,
    UpdateMailSettingsInput,
  } from '@base/features/instance-settings/domain/entities/mail-settings.entity.ts';
  import { mailSettingsMessages as messages } from '@base/features/instance-settings/presentation/messages/mail-settings.messages.ts';
  import { relayDescription } from '@base/features/instance-settings/presentation/presenters/mail-settings.presenter.ts';
  import MailAccountFields from './MailAccountFields.svelte';
  import MailSection from './MailSection.svelte';
  import MailServerFields from './MailServerFields.svelte';
  import { createMailRelayForm } from './mail-relay-form.state.svelte.ts';

  interface Props {
    settings: MailSettings;
    disabled: boolean;
    saving: boolean;
    /** Calls `saved` when the server holds the values. */
    onSave: (input: UpdateMailSettingsInput, saved: () => void) => void;
  }

  let { settings, disabled, saving, onSave }: Props = $props();

  const form = createMailRelayForm(() => settings);
  let element = $state<HTMLFormElement | null>(null);
</script>

<MailSection title={t(messages.relayTitle)} description={relayDescription(settings)}>
  <form
    bind:this={element}
    class="flex flex-col gap-4"
    novalidate
    onsubmit={event => {
      event.preventDefault();
      if (!saving) form.submit(element, onSave);
    }}
  >
    <MailServerFields {form} disabled={disabled || saving} />
    <MailAccountFields {form} disabled={disabled || saving} />
    <FormActions>
      <SubmitButton label={t(messages.save)} pending={saving} blocked={disabled} />
    </FormActions>
  </form>
</MailSection>
