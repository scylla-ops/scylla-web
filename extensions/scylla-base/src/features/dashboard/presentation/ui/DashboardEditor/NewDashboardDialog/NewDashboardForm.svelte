<script lang="ts">
  import { createFieldErrors, FieldMessage, formMessages, SubmitButton } from '@scylla/ui';
  import { Button, Checkbox, DialogFooter, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { editorMessages as messages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
  import type { DashboardStart } from '@base/features/dashboard/presentation/ui/dashboards.state.svelte.ts';

  interface Props {
    /** The open dashboard: "Current dashboard" copies it. */
    current: { id: string; name: string } | null;
    onCreate: (name: string, start: DashboardStart, makeDefault: boolean) => void | Promise<void>;
    onClose: () => void;
  }

  let { current, onCreate, onClose }: Props = $props();

  type Choice = 'calm' | 'current' | 'bento' | 'blank';

  const formId = $props.id();
  let name = $state('');
  let choice = $state<Choice>('calm');
  let makeDefault = $state(false);
  let pending = $state(false);
  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({ name: name.trim() === '' && formMessages.required }));

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (pending || !errors.check(form)) return;
    pending = true;
    try {
      await onCreate(name, start(), makeDefault);
    } catch {
      // The global mutation handler toasts the error. The dialog stays open.
    } finally {
      pending = false;
    }
  };

  const CHOICES = $derived([
    { id: 'calm' as const, title: t(messages.calm), hint: t(messages.calmHint) },
    ...(current
      ? [{ id: 'current' as const, title: t(messages.currentDashboard), hint: t(messages.copyOf(current.name)) }]
      : []),
    { id: 'bento' as const, title: t(messages.bento), hint: t(messages.bentoHint) },
    { id: 'blank' as const, title: t(messages.blank), hint: t(messages.blankHint) },
  ]);

  const start = (): DashboardStart =>
    choice === 'current' && current ? { copyOf: current.id } : { template: choice === 'current' ? 'blank' : choice };

  const BLOCKS: Readonly<Record<Choice, string[]>> = {
    calm: ['col-span-2 bg-foreground/40', 'col-span-2', 'col-span-1 row-span-2', 'col-span-1 row-span-2'],
    current: ['col-span-1 row-span-2', 'col-span-1', 'col-span-1', 'col-span-1 row-span-1'],
    bento: ['col-span-1 row-span-2', 'col-span-1', 'col-span-1', 'col-span-2'],
    blank: [],
  };
</script>

<!-- The footer is a child of the dialog, not of the form, so it stays sticky: the submit button
     names the form. -->
<form
  bind:this={form}
  id={formId}
  novalidate
  class="flex flex-col gap-4"
  onsubmit={submit}
>
  <div class="flex flex-col gap-1.5">
    <Label for="{formId}-name" class="text-xs text-muted-foreground">{t(messages.name)}</Label>
    <Input
      id="{formId}-name"
      bind:value={name}
      aria-invalid={errors.errorOf('name') ? true : undefined}
      aria-describedby={errors.errorOf('name') ? `${formId}-name-error` : undefined}
    />
    <FieldMessage id="{formId}-name-error" message={errors.errorOf('name')} />
  </div>
  <div class="flex flex-col gap-2">
    <p class="text-xs text-muted-foreground">{t(messages.startFrom)}</p>
    <div role="radiogroup" aria-label={t(messages.startFrom)} class="grid grid-cols-2 gap-3">
      {#each CHOICES as option (option.id)}
        <button
          type="button"
          role="radio"
          aria-checked={choice === option.id}
          class={cn(
            'flex flex-col gap-2 rounded-xl border p-2.5 text-left',
            choice === option.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent',
          )}
          onclick={() => (choice = option.id)}
        >
          <span aria-hidden="true" class="grid h-24 grid-cols-2 grid-rows-3 gap-1 rounded-lg bg-muted/70 p-2">
            {#each BLOCKS[option.id] as block, index (index)}
              <span class={cn('rounded-sm bg-foreground/15', block)}></span>
            {/each}
          </span>
          <span class={cn('text-sm', choice === option.id && 'text-primary')}>{option.title}</span>
          <span class="text-xs text-muted-foreground">{option.hint}</span>
        </button>
      {/each}
    </div>
  </div>
  <Label class="flex items-center gap-2 text-sm font-normal">
    <Checkbox bind:checked={makeDefault} />
    {t(messages.makeDefault)}
  </Label>
</form>
<DialogFooter note={t(messages.landInEditMode)}>
  <Button type="button" variant="outline" data-dialog-dismiss onclick={onClose}>
    {t(messages.cancel)}
  </Button>
  <SubmitButton form={formId} label={t(messages.createDashboard)} {pending} />
</DialogFooter>
