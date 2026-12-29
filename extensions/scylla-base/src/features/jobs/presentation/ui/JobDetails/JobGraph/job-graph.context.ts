import { createContext } from 'svelte';

/** What a node of the graph needs from the graph: xyflow hands a node only its own props. */
export interface JobGraphContext {
  /** Opens the log of the node, or of the whole job with `null`. */
  select: (nodeId: string | null) => void;
  /** Whether the log of the node, or of the whole job, is open. */
  isSelected: (nodeId: string | null) => boolean;
  /** The seconds that the node ran. It moves with the clock. */
  durationOf: (nodeId: string) => number | null;
}

export const [getJobGraph, setJobGraph] = createContext<JobGraphContext>();

/** The handles of the editor, with no hover: nothing links here. */
export const JOB_HANDLE = 'size-2.5! border-[1.5px]! bg-card!';
