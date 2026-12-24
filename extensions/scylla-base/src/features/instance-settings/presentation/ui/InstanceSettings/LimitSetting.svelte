<script lang="ts">
  import { createFieldErrors, FieldMessage, SubmitButton } from '@scylla/ui';
  import { Input, Label } from '@scylla/ui/primitives';
  import { tellNoChanges } from '@shared/utils/no-changes.ts';
  import { instanceSettingsMessages as messages } from '@base/features/instance-settings/presentation/messages/instance-settings.messages.ts';

  interface Props {
    /** The id of the number field. Its label names the section. */
    id: string;
    label: string;
    description: string;
    saveLabel: string;
    /** The number of the server. Unset while it loads. */
    value: number | undefined;
    disabled: boolean;
    saving: boolean;
    /** Saves a new number. `done` runs after the save, and shows the number of the server again. */
    onSave: (limit: number, done: () => void) => void;
  }

  let { id, label, description, saveLabel, value, disabled, saving, onSave }: Props = $props();

  /** What the user typed. `null`: the number of the server. */
  let text = $state<string | null>(null);
  const shown = $derived(text ?? String(value ?? ''));
  const typed = $derived(/^\d{1,9}$/.test(shown) ? Number(shown) : null);

  let section = $state<HTMLElement | null>(null);
  const errors = createFieldErrors(() => ({ limit: typed === null && messages.limitInvalid }));

  const save = () => {
    if (saving || !errors.check(section) || typed === null) return;
    if (typed === value) return tellNoChanges();
    onSave(typed, () => (text = null));
  };
</script>

<section
  bind:this={section}
  aria-labelledby="{id}-label"
  class="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
>
  <div class="min-w-0">
    <Label id="{id}-label" for={id} class="text-base font-semibold">{label}</Label>
    <p class="mt-1 text-sm text-muted-foreground">{description}</p>
  </div>
  <div class="flex shrink-0 flex-col gap-2">
    <div class="flex items-center gap-2">
      <Input
        {id}
        class="w-28"
        type="number"
        min="0"
        max="999999999"
        value={shown}
        {disabled}
        aria-invalid={errors.errorOf('limit') ? true : undefined}
        aria-describedby={errors.errorOf('limit') ? `${id}-error` : undefined}
        oninput={event => (text = event.currentTarget.value)}
      />
      <SubmitButton label={saveLabel} pending={saving} blocked={disabled} onclick={save} />
    </div>
    <!-- The message takes the width of the field and its button, not more. -->
    <FieldMessage id="{id}-error" class="w-0 min-w-full" message={errors.errorOf('limit')} />
  </div>
</section>
