import { createMutation } from '@scylla/core-sdk';
import {
  canPublishVersion,
  detectParameters,
  fragmentNodesOf,
  latestVersion,
  type FragmentEntity,
} from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
import {
  nodeIdIssue,
  type NodeIdIssue,
} from '@base/features/pipeline/domain/structs/node-id.struct.ts';
import { fragmentMutations } from '@base/features/pipeline/presentation/fragment.queries.ts';
import { isRefused, refusedInField } from '@shared/presentation/presenters/field-refusal.presenter.ts';
import type { EditorLibrary } from '../editor-library.state.svelte.ts';

/** Why the name cannot be saved: the rule of a node id, or a fragment that the person cannot publish. */
export type FragmentNameIssue = NodeIdIssue | { kind: 'taken' } | { kind: 'used' };

export interface SaveFragmentParams {
  /** Read once: the dialog is built again at each opening. */
  nodes: PipelineNodeEntity[];
  /** `false`: a port leaves the selection, so the nodes stay and no block replaces them. */
  replaceable: boolean;
  library: EditorLibrary;
  pipelineName: string;
  /** `replace`: the nodes give their place to a block of the saved version. */
  onSaved: (fragment: FragmentEntity, replace: boolean) => void;
}

/**
 * The draft of a fragment, from the selected nodes. A name that the library has already
 * publishes a new version of that fragment, when the person may: the author or an admin.
 */
export const createSaveFragment = ({
  nodes,
  replaceable,
  library,
  pipelineName,
  onSaved,
}: SaveFragmentParams) => {
  const detected = detectParameters(nodes);

  let name = $state('');
  let description = $state('');
  let changes = $state('');
  let tags = $state<string[]>([]);
  let replace = $state(replaceable);
  // The fragment whose new version the person accepted to publish: a name typed again asks again.
  let confirmedId = $state<string | null>(null);
  let hidden = $state<string[]>([]);

  /**
   * The library at the start of the save, until the save fails. A save that succeeds makes the
   * library read again: the new fragment has the typed name, and the form would ask to publish a
   * version of it while the dialog closes.
   */
  let sentWith = $state.raw<readonly FragmentEntity[] | null>(null);

  const create = createMutation(() => ({
    ...fragmentMutations.create(),
    meta: refusedInField({ FRAGMENT_NAME_IN_USE: 'name' }),
  }));
  /** The name of a fragment that this library does not show yet: the server refused it. */
  let takenName = $state<string | null>(null);
  const publish = createMutation(() => fragmentMutations.publishVersion());

  const fragments = $derived(sentWith ?? library.fragments);
  const existing = $derived(fragments.find(fragment => fragment.name === name.trim()));
  const canPublish = $derived(
    !!existing &&
      !!library.author &&
      canPublishVersion(existing, { id: library.author.id, admin: library.admin }),
  );
  const nameIssue = $derived<FragmentNameIssue | null>(
    nodeIdIssue(name) ??
      (existing && !canPublish ? { kind: 'taken' } : null) ??
      (!existing && takenName === name.trim() ? { kind: 'used' } : null),
  );
  const versionNumber = $derived(existing ? latestVersion(existing).number + 1 : 1);
  const parameters = $derived(detected.filter(parameter => !hidden.includes(parameter.key)));
  /** Also after the save, while the dialog closes: a second Enter does not save again. */
  const saving = $derived(sentWith !== null);
  const confirmed = $derived(!!existing && confirmedId === existing.id);
  /** The library and the person are there: the form knows if the name is a new one. */
  const ready = $derived(!!library.author && !!library.workspaceId);
  const canSave = $derived(!nameIssue && (!existing || confirmed) && ready && !saving);

  const outcome = {
    onSuccess: (fragment: FragmentEntity) => onSaved(fragment, replace && replaceable),
    onError: (error: unknown) => {
      sentWith = null;
      if (isRefused(error, 'FRAGMENT_NAME_IN_USE')) takenName = name.trim();
    },
  };

  return {
    detected,
    get name() {
      return name;
    },
    set name(next: string) {
      name = next;
      // A name typed again asks again: the person accepts each new version once, at the end.
      confirmedId = null;
    },
    get description() {
      return description;
    },
    set description(next: string) {
      description = next;
    },
    get changes() {
      return changes;
    },
    set changes(next: string) {
      changes = next;
    },
    get tags() {
      return tags;
    },
    /** A new version of a fragment that has this name: the person must accept it. */
    get confirmed() {
      return confirmed;
    },
    set confirmed(next: boolean) {
      confirmedId = next && existing ? existing.id : null;
    },
    get replace() {
      return replace;
    },
    set replace(next: boolean) {
      replace = next;
    },
    get nameIssue() {
      return nameIssue;
    },
    /** The fragment that the save gives a new version, if any. */
    get existing() {
      return existing;
    },
    get versionNumber() {
      return versionNumber;
    },
    get saving() {
      return saving;
    },
    get ready() {
      return ready;
    },

    isExposed: (key: string) => !hidden.includes(key),
    /** A parameter that is not exposed keeps its value in the nodes: each pipeline runs it as is. */
    setExposed(key: string, exposed: boolean) {
      hidden = exposed ? hidden.filter(other => other !== key) : [...hidden, key];
    },

    addTag(raw: string) {
      const tag = raw.trim().toLowerCase();
      if (tag && !tags.includes(tag)) tags = [...tags, tag];
    },
    removeTag(tag: string) {
      tags = tags.filter(other => other !== tag);
    },

    save() {
      const author = library.author;
      if (!canSave || !author || !library.workspaceId) return;
      const content = { nodes: fragmentNodesOf(nodes), parameters, author };
      sentWith = library.fragments;

      if (existing) {
        const lines = changes
          .split('\n')
          .map(line => line.trim())
          .filter(Boolean);
        publish.mutate({ id: existing.id, ...content, changes: lines }, outcome);
        return;
      }
      create.mutate(
        {
          workspaceId: library.workspaceId,
          name: name.trim(),
          description: description.trim(),
          tags,
          sourcePipeline: pipelineName,
          ...content,
        },
        outcome,
      );
    },
  };
};

export type SaveFragment = ReturnType<typeof createSaveFragment>;
