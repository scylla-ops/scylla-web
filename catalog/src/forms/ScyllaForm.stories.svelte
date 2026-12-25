<script module lang="ts">
  import { FormItemType, ScyllaForm, type FormItem, type FormLabelPart } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  type Ids = 'name' | 'email' | 'plan' | 'token';

  const ITEMS: readonly FormItem<Ids>[] = [
    {
      id: 'name',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'Name',
      placeholder: 'Ada Lovelace',
      autocomplete: 'name',
    },
    {
      id: 'email',
      type: FormItemType.Input,
      inputType: 'email',
      label: 'Email',
      autocomplete: 'email',
      description: 'We send the invitation there.',
      // A plain descriptor: the `msg` macro compiles in `.ts` files only.
      validate: value =>
        value.includes('@') ? undefined : { id: 'catalog.email', message: 'Enter an email address.' },
    },
    {
      id: 'plan',
      type: FormItemType.Select,
      label: 'Plan',
      placeholder: 'Pick one',
      options: [
        { label: 'Free', value: 'free' },
        { label: 'Pro', value: 'pro' },
      ],
    },
    {
      id: 'token',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'Token',
      defaultValue: 'sk_live_51H8x2dLkq9',
      readonly: true,
      optional: true,
    },
  ];

  const FILLED: readonly FormItem<Ids>[] = ITEMS.map(item => ({
    ...item,
    defaultValue: { name: 'Ada', email: 'ada', plan: 'pro', token: item.defaultValue }[item.id],
  }));

  const LONG = `${'A long line that goes on and on, '.repeat(20)}
Second paragraph.`;

  const DESCRIPTION: readonly FormItem<'description'>[] = [
    {
      id: 'description',
      type: FormItemType.Textarea,
      label: 'Description',
      placeholder: 'Add a description…',
      defaultValue: LONG,
      maxLength: 1024,
      optional: true,
    },
  ];

  const DISABLED: readonly FormItem<Ids>[] = ITEMS.map(item => ({ ...item, disabled: true }));

  const { Story } = defineMeta({ title: 'Forms/ScyllaForm', component: ScyllaForm });
</script>

{#snippet startAgain({ isPending, restart }: FormLabelPart)}
  <button
    type="button"
    disabled={isPending}
    onclick={restart}
    class="shrink-0 cursor-pointer text-sm leading-snug whitespace-nowrap text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
  >
    Start again
  </button>
{/snippet}

<Story name="Cases" asChild>
  <div class="grid max-w-4xl grid-cols-1 gap-10 md:grid-cols-2">
    <Specimen label="empty: press Invite to see the messages" class="w-full">
      <ScyllaForm items={ITEMS} onSubmit={() => {}} buttonLabel="Invite" autofocus={false} class="w-full" />
    </Specimen>
    <Specimen label="error from the server" class="w-full">
      <ScyllaForm
        items={FILLED}
        onSubmit={() => {}}
        errors={{ name: 'This name is already taken.' }}
        buttonLabel="Invite"
        autofocus={false}
        class="w-full"
      />
    </Specimen>
    <Specimen label="one field: no line about the required fields" class="w-full">
      <ScyllaForm
        items={ITEMS.slice(0, 1)}
        onSubmit={() => {}}
        buttonLabel="Invite"
        autofocus={false}
        class="w-full"
      />
    </Specimen>
    <Specimen label="text area: grows, drags, counter near the limit" class="w-full">
      <ScyllaForm items={DESCRIPTION} onSubmit={() => {}} buttonLabel="Save" autofocus={false} class="w-full" />
    </Specimen>
    <Specimen label="a part at the end of a label" class="w-full">
      <ScyllaForm
        items={FILLED.map(item => (item.id === 'email' ? { ...item, labelEnd: startAgain } : item))}
        onSubmit={() => {}}
        buttonLabel="Invite"
        autofocus={false}
        class="w-full"
      />
    </Specimen>
    <Specimen label="pending" class="w-full">
      <ScyllaForm items={FILLED} onSubmit={() => {}} isPending buttonLabel="Invite" autofocus={false} class="w-full" />
    </Specimen>
    <Specimen label="disabled fields" class="w-full">
      <ScyllaForm items={DISABLED} onSubmit={() => {}} buttonLabel="Invite" autofocus={false} class="w-full" />
    </Specimen>
  </div>
</Story>
