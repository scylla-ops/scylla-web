<script lang="ts">
  import { Button, Input, Label } from '@scylla/ui/primitives';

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
  const canSave = $derived(!disabled && typed !== null && typed !== value && !saving);

  const save = () => {
    if (typed !== null) onSave(typed, () => (text = null));
  };
</script>

<section
  aria-labelledby="{id}-label"
  class="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
>
  <div class="min-w-0">
    <Label id="{id}-label" for={id} class="text-base font-semibold">{label}</Label>
    <p class="mt-1 text-sm text-muted-foreground">{description}</p>
  </div>
  <div class="flex shrink-0 items-center gap-2">
    <Input
      {id}
      class="w-28"
      type="number"
      min="0"
      max="999999999"
      value={shown}
      {disabled}
      oninput={event => (text = event.currentTarget.value)}
    />
    <Button disabled={!canSave} onclick={save}>{saveLabel}</Button>
  </div>
</section>
