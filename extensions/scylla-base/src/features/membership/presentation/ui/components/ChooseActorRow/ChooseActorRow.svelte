<script lang="ts">
  import { onMount } from 'svelte';
  import {
    createFieldErrors,
    FieldMessage,
    SearchSelect,
    SubmitButton,
    type SearchSelectOption,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Button } from '@scylla/ui/primitives';
  import { Identity } from '@shared/presentation/ui';
  import { membershipMessages } from '../../../messages/membership.messages.ts';
  import type { ActorChoice } from '../../../presenters/actor-choice.presenter.ts';
  import { memberProfile } from '../../../presenters/member-rows.presenter.ts';

  interface Props {
    choices: readonly ActorChoice[];
    /** Rows can still arrive. */
    loading?: boolean;
    /** The members or the apps did not load: no row does not mean that no one is left. */
    failed?: boolean;
    onChoose: (choice: ActorChoice) => void;
    onCancel: () => void;
  }

  let { choices, loading = false, failed = false, onChoose, onCancel }: Props = $props();

  let chosen = $state('');
  const byId = $derived(new Map(choices.map(one => [one.id, one])));
  const choice = $derived(byId.get(chosen));
  const options = $derived(choices.map(one => ({ ...one, value: one.id, label: one.name })));

  const uid = $props.id();
  let root = $state<HTMLElement | null>(null);
  // The button that opens this row can be at the end of a long list, far from it.
  onMount(() => root?.querySelector<HTMLElement>('[role="combobox"]')?.focus());
  const errors = createFieldErrors(() => ({ member: !choice && membershipMessages.needsMember }));

  const next = () => {
    if (errors.check(root) && choice) onChoose(choice);
  };

  const profileOf = (one: ActorChoice) =>
    memberProfile({ name: one.name, handle: one.handle ?? '' });
</script>

{#snippet row(option: SearchSelectOption)}
  {@const one = byId.get(option.value)}
  {#if one}
    <span class="flex min-w-0 items-center gap-2">
      <Identity format="cell" profile={profileOf(one)} kind={one.kind} />
      {#if one.hint}
        <span class="truncate text-xs text-muted-foreground">{one.hint}</span>
      {/if}
    </span>
  {/if}
{/snippet}

{#snippet chip(option: SearchSelectOption)}
  {@const one = byId.get(option.value)}
  {#if one}
    <Identity
      format="chip"
      class="shrink"
      profile={profileOf(one)}
      kind={one.kind}
      onRemove={() => (chosen = '')}
    />
  {/if}
{/snippet}

<div bind:this={root} class="flex flex-col gap-2 rounded-xl border p-4">
  <div class="flex items-center gap-2">
    <SearchSelect
      class="flex-1"
      {options}
      bind:value={chosen}
      {loading}
      focusOnMount
      placeholder={t(membershipMessages.chooseMember)}
      aria-label={t(membershipMessages.member)}
      aria-invalid={!!errors.errorOf('member')}
      aria-describedby={errors.errorOf('member') ? `${uid}-error` : undefined}
      emptyText={t(failed ? membershipMessages.actorsLoadError : membershipMessages.noMemberToAdd)}
      {row}
      {chip}
    />
    <SubmitButton label={t(membershipMessages.chooseRole)} onclick={next} />
    <Button variant="ghost" onclick={onCancel}>{t(membershipMessages.cancel)}</Button>
  </div>
  <FieldMessage id="{uid}-error" message={errors.errorOf('member')} />
</div>
