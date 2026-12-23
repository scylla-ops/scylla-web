<script lang="ts">
  import { Button, Checkbox, DialogFooter, Input, Label } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import { nodeIdIssueText } from '@base/features/pipeline/presentation/presenters/node-issue.presenter.ts';
  import type { EditorLibrary } from '../editor-library.state.svelte.ts';
  import { createSaveFragment } from './save-fragment.state.svelte.ts';
  import FragmentParametersTable from './FragmentParametersTable.svelte';
  import TagsField from './TagsField.svelte';
  import TextArea from './TextArea.svelte';
  import VisibilityChoice from './VisibilityChoice.svelte';

  interface Props {
    nodes: PipelineNodeEntity[];
    replaceable: boolean;
    library: EditorLibrary;
    pipelineName: string;
    onSaved: (fragment: FragmentEntity, replace: boolean) => void;
    onCancel: () => void;
  }

  let { nodes, replaceable, library, pipelineName, onSaved, onCancel }: Props = $props();

  // svelte-ignore state_referenced_locally
  const draft = createSaveFragment({ nodes, replaceable, library, pipelineName, onSaved });

  const wrongName = $derived(!!draft.name && !!draft.nameIssue);
  const nameHint = $derived.by(() => {
    if (!draft.name) return '';
    if (draft.nameIssue) {
      return draft.nameIssue.kind === 'taken'
        ? t(libraryMessages.nameTaken)
        : nodeIdIssueText(draft.nameIssue);
    }
    return draft.existing ? '' : t(libraryMessages.nameHint(draft.name.trim()));
  });
  const replaceDetail = $derived(
    t(libraryMessages.replaceSelectionDetail(nodes.length, draft.name.trim() || '…')),
  );
</script>

<!-- The body of the dialog scrolls, under its sticky footer: the form has no scroll of its own. -->
<form
  class="flex flex-col gap-5"
  novalidate
  onsubmit={event => {
    event.preventDefault();
    draft.save();
  }}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-1.5">
      <Label for="fragment-name">{t(libraryMessages.name)}</Label>
      <Input
        id="fragment-name"
        bind:value={draft.name}
        class="font-mono"
        autocomplete="off"
        aria-invalid={wrongName}
        aria-describedby="fragment-name-hint"
      />
      <!-- The room of the longest issue, three lines in French: a name that a person types does
        not move the form. An issue is never cut. -->
      <p id="fragment-name-hint" class="min-h-12 text-xs" title={nameHint || undefined}>
        <span class={wrongName ? 'text-destructive' : 'line-clamp-3 text-muted-foreground'}>
          {nameHint}
        </span>
      </p>
    </div>
    <TagsField {draft} />
  </div>

  {#if draft.existing && !draft.nameIssue}
    <!-- The name of another fragment: saving changes it for each pipeline that links it. -->
    <label
      class="flex items-center gap-2.5 rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5"
    >
      <Checkbox bind:checked={draft.confirmed} />
      <span class="min-w-0 text-sm">
        <span class="block font-medium">
          {t(libraryMessages.newVersionOf(draft.existing.name, draft.versionNumber))}
        </span>
        <span class="text-muted-foreground">{t(libraryMessages.newVersionWarning)}</span>
      </span>
    </label>
  {/if}

  {#if draft.existing}
    <TextArea id="fragment-changes" label={t(libraryMessages.changes)} bind:value={draft.changes} />
  {:else}
    <TextArea
      id="fragment-description"
      label={t(libraryMessages.description)}
      bind:value={draft.description}
    />
  {/if}

  <FragmentParametersTable {draft} />
  <VisibilityChoice workspaceName={library.workspaceName} />

  <label class="flex items-center gap-2.5">
    <Checkbox bind:checked={draft.replace} disabled={!replaceable} />
    <span class="min-w-0 text-sm">
      <span class="block font-medium">{t(libraryMessages.replaceSelection)}</span>
      {#if replaceable}
        <!-- One box for each name: the text has the name that the person types. -->
        <span
          class="line-clamp-3 min-h-15 text-muted-foreground sm:line-clamp-2 sm:min-h-10"
          title={replaceDetail}
          data-part="replace-detail"
        >
          {replaceDetail}
        </span>
      {:else}
        <span class="text-muted-foreground">{t(libraryMessages.replaceBlockedByPort)}</span>
      {/if}
    </span>
  </label>

  <DialogFooter>
    <!-- The form stays on the page while the dialog closes: a button with no type would save it. -->
    <Button type="button" variant="outline" data-dialog-dismiss onclick={onCancel}>
      {t(libraryMessages.cancel)}
    </Button>
    <Button type="submit" disabled={!draft.canSave}>
      {t(
        draft.existing
          ? libraryMessages.publishVersion(draft.versionNumber)
          : libraryMessages.saveVersion(1),
      )}
    </Button>
  </DialogFooter>
</form>
