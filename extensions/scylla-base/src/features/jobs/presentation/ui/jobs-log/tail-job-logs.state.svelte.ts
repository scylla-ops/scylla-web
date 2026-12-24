import { getModuleDomain } from '@scylla/core-sdk';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { JobLog, JobLogStream } from '@base/features/jobs/domain/entities/job.entity.ts';
import type { JobsModule } from '@base/features/jobs/jobs.module.ts';
import type { AnsiState } from '@base/features/jobs/presentation/presenters/ansi.presenter.ts';
import {
  readLogLine,
  type LogLine,
} from '@base/features/jobs/presentation/presenters/log-lines.presenter.ts';

/** Lines are buffered and flushed on a timer: publishing per line is O(n²) and makes the stream lag and drop lines. */
const FLUSH_INTERVAL_MS = 150;
/** The lines read at most at each flush: a long finished log arrives whole and must not block the page. */
const LINES_PER_FLUSH = 5000;

/** A new try with no answer after this time: the stream is open, and the job writes nothing yet. */
const SILENT_RETRY_MS = 3000;

const NO_LINES: readonly LogLine[] = [];

/** The lines of one stream, filed. It grows in place: it is not state, `version` tells when. */
interface FiledLines {
  all: LogLine[];
  byNode: Map<string, LogLine[]>;
  errors: Map<string | null, number>;
}

const noFiledLines = (): FiledLines => ({ all: [], byNode: new Map(), errors: new Map() });

const fileLine = ({ all, byNode, errors }: FiledLines, line: LogLine) => {
  all.push(line);
  const nodeLines = byNode.get(line.nodeId);
  if (nodeLines) nodeLines.push(line);
  else byNode.set(line.nodeId, [line]);
  if (line.isError) {
    errors.set(null, (errors.get(null) ?? 0) + 1);
    errors.set(line.nodeId, (errors.get(line.nodeId) ?? 0) + 1);
  }
};

export interface TailedLogs {
  /** Grows at each publish. Read it to follow `linesOf` and `errorCount`. */
  readonly version: number;
  /** The lines of one node, or of the whole job (`null`), in order. The array grows in place. */
  linesOf: (nodeId: string | null) => readonly LogLine[];
  /** The error lines of one node, or of the whole job (`null`). */
  errorCount: (nodeId: string | null) => number;
  readonly isLoading: boolean;
  /** A failure before any line: the viewer shows it instead of an empty log. */
  readonly isError: boolean;
  readonly isEnded: boolean;
  /** The failure of the stream. After some lines, they stay and the viewer says it stopped. */
  readonly error: ScyllaError | null;
  /** A new try runs: `isError` and `error` keep the last failure until its first answer. */
  readonly isRetrying: boolean;
  /**
   * Reads the stream again from its first line. The lines on screen stay until the new stream has
   * as many, so the log does not become short and then long again.
   */
  retry: () => void;
}

export interface TailJobLogsOptions {
  jobId: () => string;
  nodeId?: () => string | undefined;
}

/**
 * A job's logs as one ordered stream: the full history, then the live lines. Each line is read
 * once (its escape codes, whether it is an error) and filed under its node. `jobId` and `nodeId`
 * are getters: the page is reused across jobs.
 */
export const createTailJobLogs = ({ jobId, nodeId }: TailJobLogsOptions): TailedLogs => {
  let version = $state(0);
  // Written, never read, by the effect: reading `version` there would run it again.
  let revision = 0;
  let isLoading = $state(true);
  let isError = $state(false);
  let isEnded = $state(false);
  let error = $state<ScyllaError | null>(null);
  let isRetrying = $state(false);
  let attempt = $state(0);

  let shown = noFiledLines();
  let openedAttempt = 0;

  $effect(() => {
    const currentJobId = jobId();
    const currentNodeId = nodeId?.();
    if (!currentJobId) return;

    let active = true;
    const pending: JobLog[] = [];
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- the parser state of each node, never state
    const styles = new Map<string, AnsiState>();

    const read = noFiledLines();
    const retries = attempt !== openedAttempt;
    openedAttempt = attempt;
    let retryTimer: number | undefined;
    /** The new try has an answer: the failure of the last one goes away. */
    const settleRetry = () => {
      window.clearTimeout(retryTimer);
      isRetrying = false;
      isError = false;
      error = null;
    };

    isEnded = false;
    if (retries) {
      isRetrying = true;
    } else {
      shown = read;
      version = ++revision;
      isLoading = true;
      settleRetry();
    }

    const fail = (failure: ScyllaError) => {
      settleRetry();
      error = failure;
      isError = shown.all.length === 0;
    };

    let stream: JobLogStream;
    try {
      stream = getModuleDomain<typeof JobsModule.domain>('jobs').jobsRepository.tailLogs(
        currentJobId,
        currentNodeId,
      );
    } catch (failure) {
      fail(ScyllaError.from(failure));
      isLoading = false;
      return;
    }

    let streamEnded = false;
    const flush = () => {
      if (!active || pending.length === 0) return;
      for (const log of pending.splice(0, LINES_PER_FLUSH)) {
        const { line, state } = readLogLine(log, styles.get(log.nodeId));
        styles.set(log.nodeId, state);
        fileLine(read, line);
      }
      if (isRetrying) settleRetry();
      const complete = streamEnded && pending.length === 0;
      if (read.all.length >= shown.all.length || complete) shown = read;
      version = ++revision;
    };
    const flushTimer = window.setInterval(flush, FLUSH_INTERVAL_MS);
    if (retries) retryTimer = window.setTimeout(settleRetry, SILENT_RETRY_MS);

    const consume = async () => {
      isLoading = false;
      try {
        for await (const log of stream.logs) {
          if (!active) break;
          pending.push(log);
        }
        if (!active) return;
        streamEnded = true;
        isEnded = true;
        flush(); // the last lines are not lost between two ticks
        if (isRetrying) settleRetry();
      } catch (failure) {
        // After the cleanup, the failure is the cancel itself.
        if (!active) return;
        const thrown = ScyllaError.from(failure);
        thrown.log();
        flush();
        fail(thrown);
      }
    };

    void consume();

    return () => {
      active = false;
      window.clearInterval(flushTimer);
      window.clearTimeout(retryTimer);
      stream.cancel();
    };
  });

  return {
    get version() {
      return version;
    },
    linesOf: (id: string | null) => {
      void version;
      return id === null ? shown.all : (shown.byNode.get(id) ?? NO_LINES);
    },
    errorCount: (id: string | null) => {
      void version;
      return shown.errors.get(id) ?? 0;
    },
    get isLoading() {
      return isLoading;
    },
    get isError() {
      return isError;
    },
    /** The stream ended by itself: no more line comes. */
    get isEnded() {
      return isEnded;
    },
    get error() {
      return error;
    },
    get isRetrying() {
      return isRetrying;
    },
    retry: () => {
      if (!isRetrying) attempt += 1;
    },
  };
};
