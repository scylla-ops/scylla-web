import { msg, plural } from '@lingui/core/macro';

export const jobsMessages = {
  pipelineIdMissing: msg`Pipeline ID is missing`,
  loadError: msg`We couldn't load the jobs`,
  noJobsFound: msg`No jobs found`,
  noJobsBody: msg`Run your pipeline to create the first job`,

  job: msg`Job`,
  jobs: msg`Jobs`,
  run: msg`Run`,
  runDenied: msg`You don't have permission to run this pipeline.`,
  deleteDenied: msg`You don't have permission to delete jobs.`,
  pipelineIdLabel: msg`Pipeline ID:`,
  refresh: msg`Refresh`,

  status: msg`Status`,
  jobId: msg`Job ID`,
  timeline: msg`Timeline`,
  duration: msg`Duration`,
  created: msg`Created`,
  actions: msg`Actions`,
  copyId: msg`Copy ID`,
  queuedHint: msg`queued: waiting for a runner`,
  noRunnerWithLabels: (count: number, labels: string) =>
    msg`${plural(count, {
      one: `Waiting for a runner with the label ${labels}`,
      other: `Waiting for a runner with the labels ${labels}`,
    })}`,
  runnerLabels: msg`Labels`,
  orphanedHint: msg`runner disconnected mid-run`,
  view: msg`View`,
  viewJob: (name: string) => msg`View job ${name}`,
  cancel: msg`Cancel the job`,
  rerun: msg`Re-run`,
  delete: msg`Delete`,
  deleted: msg`Job deleted`,
  cancelled: msg`Job cancelled`,

  deleteJobTitle: msg`Delete this job?`,
  deleteJobBody: (jobId: string) =>
    msg`Job ${jobId} and its logs will be deleted. You can't undo this.`,

  noNodes: msg`No nodes`,
  nodeLabel: (nodeId: string) => msg`Node ${nodeId}`,
  nodeState: (state: string) => msg`State: ${state}`,
  nodeStarted: (time: string) => msg`Started: ${time}`,
  nodeFinished: (time: string) => msg`Finished: ${time}`,
  nodeDuration: (duration: string) => msg`Duration: ${duration}`,
  jobFailed: msg`The job failed`,
  queueFullTitle: msg`Scylla cancelled this job before a runner took it`,
  queueFullBody: msg`Too many jobs of this pipeline waited for a runner, and this job was the oldest one. The instance admin sets this limit. Scylla deletes this job 24 hours after its end.`,
  attempt: (attempt: number, maxAttempts: number) => msg`Attempt ${attempt}/${maxAttempts}`,
  groupLabel: (count: number, status: string) => msg`${count} ${status} nodes`,
  groupShare: (count: number, total: number, percent: number) =>
    msg`${count} / ${total} nodes (${percent}%)`,

  jobIdMissing: msg`Job ID is missing`,
  jobNotFound: msg`Job not found`,
  jobLoadError: msg`We couldn't load this job`,
  copyJobId: msg`Copy job id`,
  details: msg`Details`,
  facts: msg`Facts of the job`,
  // `context` separates the group of the details from the action that runs a pipeline.
  runGroup: msg({ context: 'group', message: 'Run' }),
  // `context` separates it from the column header: "Créé le" vs "Créé".
  startedPrefix: msg({ context: 'date-prefix', message: 'Started' }),
  createdPrefix: msg({ context: 'date-prefix', message: 'Created' }),
  // `context`: the label of a time of the run in the details, before a date or only an hour.
  createdTime: msg({ context: 'run-time', message: 'Created' }),
  startedTime: msg({ context: 'run-time', message: 'Started' }),
  finishedTime: msg({ context: 'run-time', message: 'Finished' }),

  logsDenied: msg`You don't have permission to view this job's logs`,
  streamingLive: msg`Streaming live output`,
  nodeExecutions: msg`Node executions`,
  wholeJob: msg`Whole job`,

  logsError: msg`We couldn't load the logs`,
  noLogs: msg`No log was written`,
  nodeSkipped: msg`It did not run, because another node of the job failed first`,
  nodeNotTaken: msg`Not taken: the path did not reach it`,
  notTaken: msg`Not taken`,
  portsChosen: (ports: string) => msg`Ports chosen: ${ports}`,
  noPortChosen: msg`No case matched: the switch opened no port.`,
  errorBranch: (nodes: string) => msg`The failure went to the error output: ${nodes}.`,
  jobGraph: msg`Graph of the job`,
  /** The name of a node of the graph: it replaces the text of the node, thus it says the state. */
  openLogsOf: (id: string, status: string) => msg`Open the logs of ${id}, ${status}`,
  runner: msg`Runner`,
  runnerStep: msg`runner`,
  tryAgain: msg`Try again`,
  liveTailStopped: msg`The live log was interrupted. The lines above are still valid.`,

  // The context menu of a row.
  idCopied: msg`ID copied`,
  loading: msg`Loading…`,
};
