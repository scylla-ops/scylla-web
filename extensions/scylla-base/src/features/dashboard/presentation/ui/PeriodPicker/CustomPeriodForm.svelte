<script lang="ts">
  import { createFieldErrors, FieldMessage, formMessages, SubmitButton } from '@scylla/ui';
  import { untrack } from 'svelte';
  import { Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { dashboardMessages as messages } from '@base/features/dashboard/presentation/messages/dashboard.messages.ts';
  import { customPeriodIssueText } from '@base/features/dashboard/presentation/presenters/period-options.presenter.ts';
  import { customPeriodIssue } from '@base/features/dashboard/presentation/presenters/period.presenter.ts';
  import type { Day } from '@base/features/dashboard/presentation/presenters/zoned-day.presenter.ts';

  interface Props {
    from: Day;
    to: Day;
    today: Day;
    onApply: (from: Day, to: Day) => void;
  }

  let { from, to, today, onApply }: Props = $props();

  let draftFrom = $state(untrack(() => from));
  let draftTo = $state(untrack(() => to));

  const id = $props.id();
  const issue = $derived(customPeriodIssue(draftFrom, draftTo, today));
  let form = $state<HTMLFormElement | null>(null);
  const errors = createFieldErrors(() => ({
    period: issue && (issue === 'incomplete' ? formMessages.required : formMessages.notValid),
  }));
  /** A date that is missing is not wrong before the submit. */
  const message = $derived(customPeriodIssueText(issue) ?? errors.errorOf('period'));
  const wrongDay = $derived(
    !message
      ? null
      : issue === 'end-in-future' || (issue === 'incomplete' && draftFrom)
        ? 'to'
        : 'from',
  );
</script>

<form
  bind:this={form}
  novalidate
  class="grid gap-3"
  aria-labelledby="{id}-title"
  onsubmit={event => {
    event.preventDefault();
    if (errors.check(form)) onApply(draftFrom, draftTo);
  }}
>
  <h2 id="{id}-title" class="text-sm">{t(messages.chooseDays)}</h2>
  <div class="grid grid-cols-2 gap-3">
    <div class="grid gap-1.5">
      <Label for="{id}-from">{t(messages.firstDay)}</Label>
      <Input
        id="{id}-from"
        type="date"
        max={today}
        aria-invalid={wrongDay === 'from' || undefined}
        aria-describedby={wrongDay === 'from' ? `${id}-error` : undefined}
        bind:value={draftFrom}
      />
    </div>
    <div class="grid gap-1.5">
      <Label for="{id}-to">{t(messages.lastDay)}</Label>
      <Input
        id="{id}-to"
        type="date"
        max={today}
        aria-invalid={wrongDay === 'to' || undefined}
        aria-describedby={wrongDay === 'to' ? `${id}-error` : undefined}
        bind:value={draftTo}
      />
    </div>
  </div>
  <FieldMessage id="{id}-error" role="alert" {message} />
  <SubmitButton size="sm" class="justify-self-end" label={t(messages.apply)} />
</form>
