<script lang="ts">
  import type { MessageDescriptor } from '@lingui/core';
  import type { Attachment } from 'svelte/attachments';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import XIcon from '@lucide/svelte/icons/x';
  import { FieldMessage } from '@scylla/ui';
  import { Badge, Button, Input } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import {
    runnerLabelIssue,
    type RunnerLabelIssue,
  } from '@shared/domain/structs/runner-label.struct.ts';
  import { runnerLabelsMessages as messages } from '@shared/presentation/messages/runner-labels.messages.ts';

  interface Props {
    labels: readonly string[];
    onChange: (labels: string[]) => void;
    /** The name of the field of a new label, for a screen reader. */
    label?: string;
    disabled?: boolean;
    /**
     * Puts the caret in the field of a new label when the field shows, in a dialog or a popover:
     * else the focus goes to the remove button of the first label.
     */
    autofocus?: boolean;
  }

  let { labels, onChange, label, disabled = false, autofocus = false }: Props = $props();

  let input: HTMLInputElement | undefined;
  const hold: Attachment<HTMLInputElement> = element => {
    input = element;
    if (autofocus) element.focus();
  };

  const ISSUES: Record<RunnerLabelIssue, MessageDescriptor> = {
    format: messages.formatIssue,
    duplicate: messages.duplicateIssue,
    'too-many': messages.tooManyIssue,
  };

  const issueId = $props.id();

  let text = $state('');
  let issue = $state<RunnerLabelIssue | null>(null);

  /**
   * Adds the typed label, or tells why the list does not take it. The save of the parent calls it
   * first: a label typed with no Enter is not lost. `false`: the label is refused, do not save.
   */
  export const add = (): boolean => {
    const typed = text.trim();
    if (!typed) return true;
    issue = runnerLabelIssue(typed, labels);
    if (issue) {
      input?.focus();
      return false;
    }
    onChange([...labels, typed]);
    text = '';
    return true;
  };

  const remove = (gone: string) => onChange(labels.filter(one => one !== gone));
</script>

<div class="flex flex-col gap-2">
  {#if labels.length}
    <ul class="flex flex-wrap items-center gap-1.5">
      {#each labels as one (one)}
        <li class="flex">
          <Badge variant="secondary" size="md" class="pr-1 font-mono">
            <span class="[text-box:trim-both_cap_alphabetic]">{one}</span>
            <button
              type="button"
              class="inline-flex size-4 items-center justify-center rounded-full hover:bg-foreground/10 disabled:pointer-events-none"
              aria-label={t(messages.removeLabel(one))}
              {disabled}
              onclick={() => remove(one)}
            >
              <XIcon class="size-3" aria-hidden="true" />
            </button>
          </Badge>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="flex items-center gap-2">
    <Input
      bind:value={text}
      class="font-mono"
      placeholder={t(messages.placeholder)}
      aria-label={label ?? t(messages.newLabel)}
      aria-invalid={issue ? true : undefined}
      aria-describedby={issue ? issueId : undefined}
      autocomplete="off"
      spellcheck={false}
      {disabled}
      {@attach hold}
      oninput={() => (issue = null)}
      onkeydown={event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        add();
      }}
    />
    <Button
      type="button"
      variant="outline"
      class="shrink-0"
      disabled={disabled || !text.trim()}
      onclick={() => add()}
    >
      <PlusIcon aria-hidden="true" />
      {t(messages.add)}
    </Button>
  </div>
  <FieldMessage id={issueId} role="alert" message={issue && t(ISSUES[issue])} />
</div>
