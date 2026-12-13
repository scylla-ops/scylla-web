export interface RunnerMetricsBucket {
  start: string;
  samples: number;
  cpuPercent: number;
  memoryBytes: number;
}

export interface RunnerMetrics {
  buckets: RunnerMetricsBucket[];
}
