import { untrack } from 'svelte';
import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
import * as pipelineDocument from '@base/features/pipeline/presentation/mappers/pipeline-document.mapper.ts';
import { pipelineIssue } from '@base/features/pipeline/domain/entities/pipeline.entity.ts';

/** Why the editor has no document yet: the pipeline loads, its load failed, or the network is off. */
export type MissingDocument = 'loading' | 'failed' | 'offline';

export interface PipelineDocumentParams {
  projectId: () => string;
  /** A default draft, or a fetched pipeline. */
  initialScript: () => string | undefined;
}

/** The editor's document: the script text is the single source of truth for both tabs. */
export const createPipelineDocument = (params: PipelineDocumentParams) => {
  let script = $state('');
  /** The saved state: the dirty check compares against it. */
  let baseline = $state('');

  // The document arrives after the first render; later edits must be kept.
  $effect(() => {
    const initial = params.initialScript();
    if (initial === undefined) return;

    const isClean = untrack(() => script === baseline);
    baseline = initial;
    if (isClean) script = initial;
  });

  const parsed = $derived(pipelineDocument.parseScript(script));
  const nodes = $derived(pipelineDocument.nodesOf(parsed.document));
  const pipelineName = $derived(pipelineDocument.nameOf(parsed.document));
  const isValid = $derived(parsed.document !== null && parsed.error === null);
  const isDirty = $derived(script !== baseline);
  /** What stops the save: the rules of the domain, on the document as it is. */
  const issue = $derived(isValid ? pipelineIssue({ name: pipelineName, nodes }) : null);

  return {
    get script() {
      return script;
    },
    get nodes() {
      return nodes;
    },
    get pipelineName() {
      return pipelineName;
    },
    get parseError() {
      return parsed.error;
    },
    get isValid() {
      return isValid;
    },
    get isDirty() {
      return isDirty;
    },
    get issue() {
      return issue;
    },

    setScript(next: string) {
      script = next;
    },

    setNodes(next: PipelineNodeEntity[]) {
      script = pipelineDocument.withNodes(parsed.document, next, params.projectId());
    },

    setName(name: string) {
      const renamed = pipelineDocument.withName(parsed.document, name);
      if (renamed !== null) script = renamed;
    },

    /** The server holds this script now: a save of it succeeded. */
    markSaved(saved: string) {
      baseline = saved;
    },
  };
};

export type PipelineDocument = ReturnType<typeof createPipelineDocument>;
