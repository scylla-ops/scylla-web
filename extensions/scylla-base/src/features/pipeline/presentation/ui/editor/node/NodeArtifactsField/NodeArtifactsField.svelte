<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { FieldMessage, GatedButton } from '@scylla/ui';
  import { Button, Input } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { MAX_ARTIFACT_PATHS } from '@base/features/pipeline/domain/structs/artifact-path.struct.ts';
  import { nodeMessages } from '@base/features/pipeline/presentation/messages/node.messages.ts';
  import { ARTIFACT_PATH_MESSAGES } from '@base/features/pipeline/presentation/presenters/node-issue.presenter.ts';
  import type { NodeDraft } from '@base/features/pipeline/presentation/ui/editor/node/node-draft.state.svelte.ts';

  interface Props {
    draft: NodeDraft;
  }

  let { draft }: Props = $props();

  const uid = $props.id();

  // Only a row that "Add a path" makes takes the focus, not the rows that the node has.
  let adding = false;
  const focusIfAdded: Attachment<HTMLInputElement> = input => {
    if (adding) input.focus();
    adding = false;
  };
</script>

<!-- The files that the server keeps at the end of a node that runs a step. -->
<div
  role="group"
  aria-labelledby="{uid}-label"
  aria-describedby="{uid}-hint"
  class="flex flex-col gap-2"
>
  <div class="flex flex-col gap-1">
    <span id="{uid}-label" class="text-sm leading-none font-medium">{t(nodeMessages.filesToKeep)}</span>
    <p id="{uid}-hint" class="text-xs text-muted-foreground">{t(nodeMessages.filesToKeepHint)}</p>
  </div>
  {#each draft.artifactRows as row, index (index)}
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <Input
          class="font-mono"
          value={row.path}
          oninput={event => draft.setArtifact(index, event.currentTarget.value)}
          placeholder={t(nodeMessages.pathPlaceholder)}
          autocapitalize="off"
          spellcheck="false"
          aria-label={t(nodeMessages.pathLabel(index + 1))}
          aria-invalid={row.issue !== null}
          aria-describedby={row.issue ? `${uid}-${index}-error` : undefined}
          {@attach focusIfAdded}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t(nodeMessages.removePath(index + 1))}
          onclick={() => draft.removeArtifact(index)}
        >
          <Trash2Icon class="size-4" />
        </Button>
      </div>
      <FieldMessage
        id="{uid}-{index}-error"
        message={row.issue && t(ARTIFACT_PATH_MESSAGES[row.issue])}
      />
    </div>
  {/each}
  <!-- The last bin that goes away gives the focus to this button. -->
  <GatedButton
    variant="outline"
    size="sm"
    class="self-start"
    data-focus-home
    allowed={draft.artifactRows.length < MAX_ARTIFACT_PATHS}
    deniedReason={t(nodeMessages.tooManyPaths(MAX_ARTIFACT_PATHS))}
    onclick={() => {
      adding = true;
      draft.addArtifact();
    }}
  >
    <PlusIcon class="size-4" />
    {t(nodeMessages.addPath)}
  </GatedButton>
</div>
