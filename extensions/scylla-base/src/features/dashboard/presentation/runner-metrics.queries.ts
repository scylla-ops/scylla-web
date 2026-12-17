import { getModuleDomain, queryOptions } from '@scylla/core-sdk';
import type { RunnerMetricsRepository } from '../domain/repository/runner-metrics.repository.ts';
import type { RunnerMetrics } from '../domain/structs/runner-metrics.struct.ts';

const repository = () =>
  getModuleDomain<{ runnerMetricsRepository: RunnerMetricsRepository }>('dashboard').runnerMetricsRepository;

const REFRESH_MS = 60_000;

export const runnerMetricsQueries = {
  lastDay: (runnerId: string | null, enabled = true) =>
    queryOptions<RunnerMetrics>({
      queryKey: ['dashboard', 'runner-metrics', runnerId] as const,
      queryFn: () => repository().lastDay(runnerId ?? ''),
      enabled: enabled && !!runnerId,
      staleTime: REFRESH_MS / 2,
      refetchInterval: REFRESH_MS,
    }),
};
