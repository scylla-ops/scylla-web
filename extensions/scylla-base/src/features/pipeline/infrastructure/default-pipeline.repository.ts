import type { PipelineRepository } from '@base/features/pipeline/domain/repository/pipeline.repository.ts';
import type {
  PipelineEntity,
  PipelineFileExport,
  PipelineMetadata,
  PipelineOrigin,
  PipelineRun,
  PipelineWithLayout,
} from '../domain/entities/pipeline.entity.ts';
import type { CommitRef } from '../domain/structs/commit-ref.struct.ts';
import type { PipelineFile } from '../domain/structs/pipeline-file.struct.ts';
import type { PipelineFileFormat } from '../domain/structs/pipeline-file-format.struct.ts';
import type { PipelineFileKey } from '../domain/structs/pipeline-key.struct.ts';
import type { PipelineLayout } from '../domain/structs/pipeline-layout.struct.ts';
import type { PipelineNodeEntity } from '../domain/entities/pipeline-node.entity.ts';
import type { IPipelineServiceClient } from '@base/generated/scylla/pipelines/v1/pipeline_service.client.ts';
import type { Pipeline } from '@base/generated/scylla/pipelines/v1/pipeline.ts';
import { DEFAULT_PAGE_SIZE, type PaginatedList, type PaginationParams } from '@scylla/ui/structs';
import { required, wrapId } from '@shared/infrastructure/grpc/wrappers.ts';
import * as grpcPipeline from './grpc-pipeline.mapper.ts';
import { linkFromDomain } from './grpc-fragment.mapper.ts';
import type { FragmentLink } from '../domain/entities/fragment.entity.ts';
import * as grpcPipelineFile from './grpc-pipeline-file.mapper.ts';
import type {
  PipelineSummaryList,
  PipelineSummaryQuery,
} from '../domain/structs/pipeline-summary.struct.ts';
import * as grpcPipelineSummary from './grpc-pipeline-summary.mapper.ts';

const PAGE_SIZE = 100;
const FIRST_PAGE: PaginationParams = { page: 1, pageSize: DEFAULT_PAGE_SIZE };

/** Reads each page of a list. */
const allPages = async (
  read: (token: string) => Promise<{ pipelines: Pipeline[]; next: string }>,
): Promise<Pipeline[]> => {
  const items: Pipeline[] = [];
  let token = '';
  do {
    const page = await read(token);
    items.push(...page.pipelines);
    token = page.next;
  } while (token);
  return items;
};

export class DefaultPipelineRepository implements PipelineRepository {
  /**
   * The version of each pipeline that this client read. `UpdatePipeline` sends it back: a pipeline
   * that changed since gives ABORTED, and the editor reads it again.
   */
  private readonly versions = new Map<string, bigint>();

  constructor(private readonly client: IPipelineServiceClient) {}

  private keep(response: Pipeline | undefined): PipelineEntity {
    const pipeline = required(response, 'pipeline');
    const entity = grpcPipeline.toDomain(pipeline);
    this.versions.set(entity.id, pipeline.version);
    return entity;
  }

  public async getMetadataByProjectId(
    projectId: string,
    pagination: PaginationParams = FIRST_PAGE,
  ): Promise<PaginatedList<PipelineMetadata>> {
    const pipelines = await allPages(async token => {
      const response = await this.client.listProjectPipelines({
        projectId: wrapId(projectId),
        page: { size: PAGE_SIZE, token },
      }).response;
      return { pipelines: response.pipelines, next: response.page?.nextToken ?? '' };
    });
    return grpcPipeline.toMetadataPage(pipelines, pagination);
  }

  public async getMetadataByWorkspaceId(
    workspaceId: string,
    pagination: PaginationParams = FIRST_PAGE,
  ): Promise<PaginatedList<PipelineMetadata>> {
    const pipelines = await allPages(async token => {
      const response = await this.client.listWorkspacePipelines({
        workspaceId: wrapId(workspaceId),
        page: { size: PAGE_SIZE, token },
      }).response;
      return { pipelines: response.pipelines, next: response.page?.nextToken ?? '' };
    });
    return grpcPipeline.toMetadataPage(pipelines, pagination);
  }

  public async getSummaries(query: PipelineSummaryQuery): Promise<PipelineSummaryList> {
    const read = (token: string) =>
      this.client.listPipelineSummaries({
        workspaceId: wrapId(query.workspaceId),
        projectIds: (query.projectIds ?? []).map(wrapId),
        pipelineIds: (query.pipelineIds ?? []).map(wrapId),
        runs: query.runs,
        order: grpcPipelineSummary.orderToProto(query.order),
        page: { size: query.limit, token },
      }).response;
    const first = await read('');
    const list = grpcPipelineSummary.listToDomain(first);
    let token = query.allPages ? (first.page?.nextToken ?? '') : '';
    while (token) {
      const next = await read(token);
      list.items.push(...grpcPipelineSummary.listToDomain(next).items);
      token = next.page?.nextToken ?? '';
    }
    return list;
  }

  public async deleteById(id: string): Promise<void> {
    await this.client.deletePipeline({ pipelineId: wrapId(id) }).response;
    this.versions.delete(id);
  }

  public async run(id: string, ref?: CommitRef): Promise<PipelineRun> {
    const { job } = await this.client.runPipeline({
      pipelineId: wrapId(id),
      ...(ref && { ref: grpcPipelineFile.refToProto(ref) }),
    }).response;
    return { needsContainer: (job?.nodes ?? []).some(node => !!node.container?.image) };
  }

  public async getFile(id: string, ref?: CommitRef): Promise<PipelineFile> {
    const { file } = await this.client.getFilePipeline({
      pipelineId: wrapId(id),
      ...(ref && { ref: grpcPipelineFile.refToProto(ref) }),
    }).response;
    return grpcPipelineFile.fileToDomain(required(file, 'pipeline file'));
  }

  public async create(pipeline: Omit<PipelineEntity, 'id'>, layout?: PipelineLayout): Promise<string> {
    const response = await this.client.createPipeline({
      name: pipeline.name,
      projectId: wrapId(pipeline.projectId),
      nodes: pipeline.nodes.map(grpcPipeline.nodeFromDomain),
      fragmentLinks: [],
      ...(layout && { layout: grpcPipeline.layoutFromDomain(layout) }),
      ...(pipeline.runnerLabels?.length && { agent: { labels: [...pipeline.runnerLabels] } }),
    }).response;
    return this.keep(response.pipeline).id;
  }

  public async getById(id: string): Promise<PipelineEntity> {
    const response = await this.client.getPipeline({ pipelineId: wrapId(id) }).response;
    return this.keep(response.pipeline);
  }

  public async getWithLayout(id: string): Promise<PipelineWithLayout> {
    const response = await this.client.getPipeline({ pipelineId: wrapId(id) }).response;
    const pipeline = required(response.pipeline, 'pipeline');
    return {
      pipeline: this.keep(pipeline),
      layout: grpcPipeline.layoutToDomain(response.layout),
      origin: grpcPipeline.originOf(pipeline),
    };
  }

  public async saveLayout(id: string, layout: PipelineLayout): Promise<void> {
    await this.client.savePipelineLayout({
      pipelineId: wrapId(id),
      layout: grpcPipeline.layoutFromDomain(layout),
    }).response;
  }

  public async exportFile(id: string, format: PipelineFileFormat): Promise<PipelineFileExport> {
    const { content, path } = await this.client.exportPipeline({
      pipelineId: wrapId(id),
      format: grpcPipeline.fileFormatToProto(format),
    }).response;
    return { content, path };
  }

  public async listFileKeys(projectId: string): Promise<PipelineFileKey[]> {
    const { files } = await this.client.listPipelineFiles({ projectId: wrapId(projectId) })
      .response;
    return files.map(file => ({ key: file.key, path: file.file?.path ?? '' }));
  }

  public async setGitEvents(id: string, allowed: boolean): Promise<PipelineOrigin> {
    const response = await this.client.setPipelineGitEvents({ pipelineId: wrapId(id), allowed })
      .response;
    return grpcPipeline.originOf(required(response.pipeline, 'pipeline'));
  }

  public async setRunnerLabels(id: string, labels: readonly string[]): Promise<PipelineEntity> {
    // A pipeline that this client never read: read it first, for its version.
    if (!this.versions.has(id)) await this.getById(id);
    const response = await this.client.updatePipeline({
      pipelineId: wrapId(id),
      version: this.versions.get(id) ?? 0n,
      agent: { labels: [...labels] },
    }).response;
    return this.keep(response.pipeline);
  }

  public async edit(
    id: string,
    nodes: PipelineNodeEntity[],
    name?: string,
    layout?: PipelineLayout,
    links?: FragmentLink[],
  ): Promise<PipelineEntity> {
    // A pipeline that this client never read: read it first, for its version.
    if (!this.versions.has(id)) await this.getById(id);
    const response = await this.client.updatePipeline({
      pipelineId: wrapId(id),
      version: this.versions.get(id) ?? 0n,
      nodes: { nodes: nodes.map(grpcPipeline.nodeFromDomain) },
      ...(name !== undefined && { name }),
      ...(layout && { layout: grpcPipeline.layoutFromDomain(layout) }),
      ...(links && { fragmentLinks: { links: links.map(linkFromDomain) } }),
    }).response;
    return this.keep(response.pipeline);
  }
}
