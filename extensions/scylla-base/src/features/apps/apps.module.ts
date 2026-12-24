import type { BreadcrumbParams, NavGroup, ScyllaModule } from '@scylla/core-sdk';
import { msg } from '@lingui/core/macro';
import BlocksIcon from '@lucide/svelte/icons/blocks';
import ServerIcon from '@lucide/svelte/icons/server';
import { Permission } from '@platform/authz';
import { grpcTransport } from '@platform/grpc';
import { AppServiceClient } from '@base/generated/scylla/apps/v1/app_service.client.ts';
import { JobServiceClient } from '@base/generated/scylla/pipelines/v1/job_service.client.ts';
import { AccessServiceClient } from '@base/generated/scylla/access/v1/access_service.client.ts';
import { AgentServiceClient } from '@base/generated/scylla/agents/v1/agent_service.client.ts';
import { CapabilityServiceClient } from '@base/generated/scylla/capabilities/v1/capability_service.client.ts';
import { appCrumbName } from './presentation/app-crumb.state.svelte.ts';
import { DefaultAppsRepository } from './infrastructure/default-apps.repository.ts';
import { appsCommands } from './presentation/apps.commands.ts';

const transport = grpcTransport.getTransport();
const appsRepository = new DefaultAppsRepository(
  new AppServiceClient(transport),
  new JobServiceClient(transport),
  new AccessServiceClient(transport),
  new AgentServiceClient(transport),
  new CapabilityServiceClient(transport),
);

/** The runners and the other apps fold under one item of the sidebar. */
const MACHINES: NavGroup = { id: 'machines', title: msg`Machines`, icon: ServerIcon };

/** The page of a runner, under its list. */
const runnerDetails = {
  path: ':appId',
  permission: Permission.READ_APP,
  // '' when the id has a wrong form: no crumb for an entity that cannot exist.
  breadcrumb: ({ appId }: BreadcrumbParams) => (appId === '' ? null : { label: appCrumbName() ?? msg`Runner` }),
  page: () => import('./presentation/ui/RunnerDetails/RunnerDetails.page.svelte'),
  share: true as const,
};

/** The page of a new runner: name and access, install, connected. */
const newRunnerPage = () => import('./presentation/ui/NewRunner/NewRunner.page.svelte');

const newRunner = {
  path: 'new',
  permission: Permission.CREATE_APP,
  breadcrumb: () => ({ label: msg`New runner` }),
  page: newRunnerPage,
};

/**
 * The same page at its install step, for a runner that exists: a reload, or "Finish setup". Its
 * crumb takes the place of the runner crumb: the trail stays the same between the two steps.
 */
const connectRunner = {
  path: ':appId/connect',
  permission: Permission.READ_APP,
  breadcrumb: () => ({ label: msg`New runner`, replacesParent: true }),
  page: newRunnerPage,
};

/** The page of another app, under its list. */
const appDetails = {
  path: ':appId',
  permission: Permission.READ_APP,
  breadcrumb: ({ appId }: BreadcrumbParams) => (appId === '' ? null : { label: appCrumbName() ?? msg`App` }),
  page: () => import('./presentation/ui/AppDetails/AppDetails.page.svelte'),
  share: true as const,
};

/** Two lists of the apps of a workspace: the runners, which run jobs, and the other apps. */
export const AppsModule = {
  id: 'apps',
  domain: {
    appsRepository,
  },
  commands: appsCommands,
  routes: {
    workspace: [
      {
        path: 'runners',
        permission: Permission.LIST_APPS_BY_WORKSPACE,
        breadcrumb: () => ({ label: msg`Runners` }),
        page: () => import('./presentation/ui/Runners/Runners.page.svelte'),
        nav: {
          section: 'workspace',
          title: msg`Runners`,
          keywords: msg`runner machine`,
          icon: ServerIcon,
          order: 40,
          group: MACHINES,
          action: { label: msg`Add a runner`, path: '/new', permission: Permission.CREATE_APP },
        },
        children: [newRunner, runnerDetails, connectRunner],
      },
      {
        path: 'agents',
        redirect: '/:workspaceSlug/runners',
        children: [
          { path: 'new', redirect: '/:workspaceSlug/runners/new' },
          { path: ':appId', redirect: '/:workspaceSlug/runners/:appId' },
          { path: ':appId/connect', redirect: '/:workspaceSlug/runners/:appId/connect' },
        ],
      },
      {
        path: 'apps',
        permission: Permission.LIST_APPS_BY_WORKSPACE,
        breadcrumb: () => ({ label: msg`Apps` }),
        page: () => import('./presentation/ui/Apps/Apps.page.svelte'),
        nav: {
          section: 'workspace',
          title: msg`Apps`,
          keywords: msg`application`,
          icon: BlocksIcon,
          order: 41,
          group: MACHINES,
          action: { label: msg`Add an app`, path: '?add', permission: Permission.CREATE_APP },
        },
        children: [appDetails],
      },
    ],
  },
} satisfies ScyllaModule;
