import type { RunnerMetrics } from '@base/features/dashboard/domain/structs/runner-metrics.struct.ts';

export interface RunnerMetricsRepository {
  lastDay(runnerId: string): Promise<RunnerMetrics>;
}
