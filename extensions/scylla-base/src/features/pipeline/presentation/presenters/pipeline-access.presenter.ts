import { getQueryClient } from '@scylla/core-sdk';
import { can, Permission } from '@platform/authz';
import type { PipelineWithLayout } from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import { PIPELINE_QUERY_KEY } from '../pipeline.query-keys.ts';

/**
 * Whether the person can open the page of a pipeline: a pipeline of the editor opens in the editor,
 * which needs the right to change it, and a file pipeline has a page to read. Reactive on the
 * rights. While the source is not known, the answer is the one of the editor.
 */
export const canOpenPipeline = (pipelineId: string | undefined): boolean => {
  if (can(Permission.UPDATE_PIPELINE)) return true;
  if (!pipelineId || !can(Permission.READ_PIPELINE)) return false;
  const known = getQueryClient().getQueryData<PipelineWithLayout>(PIPELINE_QUERY_KEY(pipelineId));
  return known?.origin.source === 'file';
};
