import type { MessageDescriptor } from '@lingui/core';
import { t } from '@scylla/ui/i18n';
import type { AppEntity } from '@base/features/apps';
import type { PipelineSummary } from '@base/features/pipeline';
import type {
  LayoutSize,
  WidgetData,
} from '@base/features/dashboard/domain/structs/dashboard-layout.struct.ts';
import { catalogMessages as m } from '@base/features/dashboard/presentation/messages/catalog.messages.ts';
import { editorMessages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
import { scheduleMessages } from '@base/features/dashboard/presentation/messages/schedules.messages.ts';
import { webhookMessages } from '@base/features/dashboard/presentation/messages/webhooks.messages.ts';

/** A way to show data, as the palette lists it. */
export type WidgetKind =
  | 'sentence'
  | 'list'
  | 'timeline'
  | 'ratio'
  | 'bars'
  | 'status-band'
  | 'capacity'
  | 'health'
  | 'line'
  | 'ranking'
  | 'heatmap'
  | 'activity'
  | 'quick-actions'
  | 'runner'
  | 'pipeline'
  | 'triggers'
  | 'integrations';

export interface KindEntry {
  kind: WidgetKind;
  group: 'kinds' | 'dedicated';
  title: MessageDescriptor;
  text: MessageDescriptor;
  /** Empty: the kind has no data that a route gives yet. */
  data: readonly WidgetData[];
}

export interface DataEntry {
  data: WidgetData;
  kind: WidgetKind;
  title: MessageDescriptor;
  hint: MessageDescriptor;
  /** The sizes that the widget can show, the default first. */
  sizes: readonly LayoutSize[];
  /** A dedicated widget shows one runner or one pipeline: the user picks it. */
  target?: WidgetTarget;
}

export type WidgetTarget = 'runner' | 'pipeline';

const entry = (
  kind: WidgetKind,
  group: KindEntry['group'],
  title: MessageDescriptor,
  text: MessageDescriptor,
  data: readonly WidgetData[] = [],
): KindEntry => ({ kind, group, title, text, data });

/** The kinds in the order of the design. */
export const KINDS: readonly KindEntry[] = [
  entry('sentence', 'kinds', m.sentence, m.sentenceText, ['summary']),
  entry('list', 'kinds', m.list, m.listText, ['needs-you']),
  entry('timeline', 'kinds', m.timeline, m.timelineText, ['last-24-hours']),
  entry('ratio', 'kinds', m.ratio, m.ratioText, ['success-rate']),
  entry('bars', 'kinds', m.bars, m.barsText, ['runs', 'run-minutes']),
  entry('status-band', 'kinds', m.statusBand, m.statusBandText, ['right-now']),
  entry('capacity', 'kinds', m.capacity, m.capacityText, ['agents']),
  entry('health', 'kinds', m.health, m.healthText, ['pipelines']),
  entry('line', 'kinds', m.line, m.lineText, ['run-duration']),
  entry('ranking', 'kinds', m.ranking, m.rankingText, ['slowest-pipelines', 'failing-pipelines']),
  entry('heatmap', 'kinds', m.heatmap, m.heatmapText, ['runs-by-hour']),
  entry('triggers', 'kinds', scheduleMessages.title, scheduleMessages.catalogHint, ['schedules']),
  entry('activity', 'kinds', m.activity, m.activityText, ['activity']),
  entry('integrations', 'kinds', webhookMessages.title, webhookMessages.catalogHint, ['webhooks']),
  entry('quick-actions', 'kinds', m.quickActions, m.quickActionsText, ['quick-actions']),
  entry('runner', 'dedicated', m.runner, m.runnerText, ['agent']),
  entry('pipeline', 'dedicated', m.pipeline, m.pipelineText, ['pipeline']),
];

export const DATA: Readonly<Record<WidgetData, DataEntry>> = {
  summary: { data: 'summary', kind: 'sentence', title: m.summary, hint: m.summaryHint, sizes: ['l', 'm'] },
  'needs-you': { data: 'needs-you', kind: 'list', title: m.needsYou, hint: m.needsYouHint, sizes: ['l', 'm', 's', 'xs'] },
  'last-24-hours': { data: 'last-24-hours', kind: 'timeline', title: m.lastDay, hint: m.lastDayHint, sizes: ['m', 'l'] },
  'success-rate': { data: 'success-rate', kind: 'ratio', title: m.successRate, hint: m.successRateHint, sizes: ['s', 'xs', 'm', 'l'] },
  runs: { data: 'runs', kind: 'bars', title: m.runs, hint: m.runsHint, sizes: ['m', 'l'] },
  'run-minutes': { data: 'run-minutes', kind: 'bars', title: m.runMinutes, hint: m.runMinutesHint, sizes: ['xs', 's', 'm', 'l'] },
  'run-duration': { data: 'run-duration', kind: 'line', title: m.runDuration, hint: m.runDurationHint, sizes: ['m', 'xs', 's', 'l'] },
  'right-now': { data: 'right-now', kind: 'status-band', title: m.rightNow, hint: m.rightNowHint, sizes: ['m', 'xs', 's', 'l'] },
  agents: { data: 'agents', kind: 'capacity', title: m.runners, hint: m.runnersHint, sizes: ['s', 'xs', 'm', 'l'] },
  pipelines: { data: 'pipelines', kind: 'health', title: m.pipelines, hint: m.pipelinesHint, sizes: ['m', 'l', 's', 'xs'] },
  activity: { data: 'activity', kind: 'activity', title: m.activity, hint: m.activityText, sizes: ['m', 'l', 's', 'xs'] },
  schedules: { data: 'schedules', kind: 'triggers', title: scheduleMessages.title, hint: scheduleMessages.catalogHint, sizes: ['m', 'xs', 's', 'l'] },
  webhooks: { data: 'webhooks', kind: 'integrations', title: webhookMessages.title, hint: webhookMessages.catalogHint, sizes: ['m', 'xs', 's', 'l'] },
  'quick-actions': { data: 'quick-actions', kind: 'quick-actions', title: m.actions, hint: m.actionsHint, sizes: ['m', 'xs', 's'] },
  'slowest-pipelines': { data: 'slowest-pipelines', kind: 'ranking', title: m.slowestPipelines, hint: m.slowestPipelinesHint, sizes: ['m', 's', 'xs', 'l'] },
  'failing-pipelines': { data: 'failing-pipelines', kind: 'ranking', title: m.failingPipelines, hint: m.failingPipelinesHint, sizes: ['m', 's', 'xs', 'l'] },
  'runs-by-hour': { data: 'runs-by-hour', kind: 'heatmap', title: m.runsByHour, hint: m.runsByHourHint, sizes: ['m', 's', 'xs', 'l'] },
  agent: { data: 'agent', kind: 'runner', title: m.runner, hint: m.oneRunnerHint, sizes: ['s', 'xs', 'm', 'l'], target: 'runner' },
  pipeline: { data: 'pipeline', kind: 'pipeline', title: m.pipeline, hint: m.onePipelineHint, sizes: ['m', 's', 'xs', 'l'], target: 'pipeline' },
};

export const kindOf = (kind: WidgetKind): KindEntry =>
  KINDS.find(item => item.kind === kind) ?? KINDS[0];

/** The palette entries whose title or data match the search. */
export const searchKinds = (query: string): KindEntry[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...KINDS];
  return KINDS.filter(
    item =>
      t(item.title).toLowerCase().includes(needle) ||
      item.data.some(data => t(DATA[data].title).toLowerCase().includes(needle)),
  );
};

/** A stored size that the widget cannot show becomes its default size. */
export const shownSize = (data: WidgetData, size: LayoutSize): LayoutSize =>
  DATA[data].sizes.includes(size) ? size : DATA[data].sizes[0];

export const SIZE_ORDER: readonly LayoutSize[] = ['xs', 's', 'm', 'l'];

const SIZE_LABELS = {
  xs: editorMessages.sizeXs,
  s: editorMessages.sizeS,
  m: editorMessages.sizeM,
  l: editorMessages.sizeL,
} as const;

/** The cells of a size on the grid of 8 columns. */
export const SIZE_CELLS: Readonly<Record<LayoutSize, { columns: number; rows: number }>> = {
  xs: { columns: 2, rows: 1 },
  s: { columns: 2, rows: 2 },
  m: { columns: 4, rows: 2 },
  l: { columns: 4, rows: 4 },
};

/** The cells of a size on the grid of 2 columns of a narrow screen. */
export const NARROW_SIZE_CELLS: Readonly<Record<LayoutSize, { columns: number; rows: number }>> = {
  xs: { columns: 1, rows: 1 },
  s: { columns: 1, rows: 2 },
  m: { columns: 2, rows: 2 },
  l: { columns: 2, rows: 4 },
};

/** The cells of a size on a grid of `columns` columns: 8 is the wide grid, else the narrow one. */
export const cellsOf = (size: LayoutSize, columns: number) =>
  columns >= 8 ? SIZE_CELLS[size] : NARROW_SIZE_CELLS[size];

export const sizeLabel = (size: LayoutSize): string => t(SIZE_LABELS[size]);

/** "2 × 2" */
export const cellsText = (size: LayoutSize): string =>
  `${SIZE_CELLS[size].columns} × ${SIZE_CELLS[size].rows}`;

/** "XS" */
export const sizeShort = (size: LayoutSize): string => size.toUpperCase();

export interface TargetOption {
  id: string;
  label: string;
  detail: string;
}

export const targetOptions = (
  kind: WidgetTarget,
  runners: readonly AppEntity[],
  pipelines: readonly PipelineSummary[],
): TargetOption[] => {
  const options =
    kind === 'runner'
      ? runners.filter(runner => !runner.disabledAt).map(runner => ({ id: runner.id, label: runner.name, detail: '' }))
      : pipelines.map(pipeline => ({ id: pipeline.id, label: pipeline.name, detail: pipeline.projectName }));
  return options.sort((a, b) => a.label.localeCompare(b.label) || a.detail.localeCompare(b.detail));
};
