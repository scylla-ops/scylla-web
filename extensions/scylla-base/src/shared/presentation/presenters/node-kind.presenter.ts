import BoxIcon from '@lucide/svelte/icons/box';
import FileCodeIcon from '@lucide/svelte/icons/file-code';
import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
import GitBranchIcon from '@lucide/svelte/icons/git-branch';
import MergeIcon from '@lucide/svelte/icons/merge';
import PackageIcon from '@lucide/svelte/icons/package';
import RocketIcon from '@lucide/svelte/icons/rocket';
import SplitIcon from '@lucide/svelte/icons/split';
import TerminalIcon from '@lucide/svelte/icons/terminal';
import type { LucideIcon } from '@scylla/ui';

/** What a node of a pipeline is: the editor and the graph of a job draw it the same. */
export type NodeKind = 'script' | 'exec' | 'switch' | 'merge';

/** The icon hints a template may give. An unknown hint falls back to the kind of the node. */
const HINTED: Record<string, LucideIcon> = {
  git: GitBranchIcon,
  package: PackageIcon,
  test: FlaskConicalIcon,
  container: BoxIcon,
  deploy: RocketIcon,
};

const KIND_ICONS: Record<NodeKind, LucideIcon> = {
  script: FileCodeIcon,
  exec: TerminalIcon,
  switch: SplitIcon,
  merge: MergeIcon,
};

export const nodeIcon = (kind: NodeKind, hint?: string): LucideIcon =>
  (hint ? HINTED[hint] : undefined) ?? KIND_ICONS[kind];

/** The kind is told by colour and icon together, never by colour alone. */
export const KIND_TONES: Record<
  NodeKind,
  { text: string; tile: string; border: string; ring: string; handle: string }
> = {
  script: {
    text: 'text-primary',
    tile: 'bg-primary/12',
    border: 'border-primary',
    ring: 'ring-primary/20',
    handle: 'border-primary!',
  },
  exec: {
    text: 'text-chart-2',
    tile: 'bg-chart-2/12',
    border: 'border-chart-2',
    ring: 'ring-chart-2/25',
    handle: 'border-chart-2!',
  },
  switch: {
    text: 'text-chart-4',
    tile: 'bg-chart-4/12',
    border: 'border-chart-4',
    ring: 'ring-chart-4/25',
    handle: 'border-chart-4!',
  },
  merge: {
    text: 'text-chart-3',
    tile: 'bg-chart-3/12',
    border: 'border-chart-3',
    ring: 'ring-chart-3/25',
    handle: 'border-chart-3!',
  },
};

/** A shebang, a comment or a `set -e` says nothing about what the node does. */
const isNoise = (line: string) => line.startsWith('#') || /^set\s/.test(line);

/** The first line of a script that says what it does. */
export const scriptPreview = (script: string): string =>
  script
    .split('\n')
    .map(line => line.trim())
    .find(line => line !== '' && !isNoise(line)) ?? '';
