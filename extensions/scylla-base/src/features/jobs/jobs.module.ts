import type { ScyllaModule } from '@scylla/core-sdk';
import { msg } from '@lingui/core/macro';
import { Permission } from '@platform/authz';
import { grpcTransport } from '@platform/grpc';
import { JobServiceClient } from '@base/generated/scylla/pipelines/v1/job_service.client.ts';
import { DefaultJobsRepository } from './infrastructure/default-jobs.repository.ts';

const jobsRepository = new DefaultJobsRepository(
  new JobServiceClient(grpcTransport.getTransport()),
);

export const JobsModule = {
  id: 'jobs',
  domain: {
    jobsRepository,
  },
  routes: {
    project: [
      {
        // Under the jobs list of `pipeline`, whose crumb shows first.
        path: 'pipelines/:pipelineId/jobs/:jobId',
        permission: Permission.READ_JOB,
        // '' when the id has a wrong form: no crumb for a job that cannot exist.
        // The short id (the rule of `shortJobId`), and the full id in a tooltip.
        breadcrumb: ({ jobId = '' }) =>
          jobId === '' ? null : { label: `#${jobId.slice(-8)}`, tooltip: msg`Job #${jobId}` },
        page: () => import('./presentation/ui/JobDetails/JobDetails.page.svelte'),
        share: true,
      },
    ],
  },
} satisfies ScyllaModule;
