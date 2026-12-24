<script lang="ts">
  import { FormActions, SubmitButton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Input, Label } from '@scylla/ui/primitives';
  import { tellNoChanges } from '@shared/utils/no-changes.ts';
  import { legalSettingsMessages as messages } from '@base/features/legal/presentation/messages/legal-settings.messages.ts';
  import LegalSection from './LegalSection.svelte';

  interface Props {
    contact: string;
    disabled: boolean;
    saving: boolean;
    /** Another card saves: one call at a time. */
    waiting: boolean;
    /** Calls `saved` when the server holds the value. */
    onSave: (contact: string, saved: () => void) => void;
  }

  let { contact, disabled, saving, waiting, onSave }: Props = $props();

  /** What the user typed. `null`: the value of the server. */
  let typed = $state<string | null>(null);
  const shown = $derived(typed ?? contact);
  const changed = $derived(typed !== null && typed.trim() !== contact);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!changed) return tellNoChanges();
    onSave(shown.trim(), () => (typed = null));
  };

  const id = $props.id();
</script>

<LegalSection title={t(messages.privacyTitle)} description={t(messages.privacyDescription)}>
  <form
    class="flex flex-col gap-2"
    novalidate
    onsubmit={submit}
  >
    <Label for={`${id}-contact`}>{t(messages.privacyContact)}</Label>
    <Input
      id={`${id}-contact`}
      class="max-w-96"
      value={shown}
      maxlength={320}
      placeholder={t(messages.privacyPlaceholder)}
      disabled={disabled || saving}
      oninput={event => (typed = event.currentTarget.value)}
    />
    <FormActions class="pt-2">
      <SubmitButton label={t(messages.save)} pending={saving} blocked={disabled || waiting} />
    </FormActions>
  </form>
</LegalSection>
