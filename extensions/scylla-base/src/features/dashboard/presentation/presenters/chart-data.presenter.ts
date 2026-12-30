import type { ChartData } from '@scylla/ui';
import { formatNumber, intlLocale, t } from '@scylla/ui/i18n';
import { formatUtcDay } from '@shared/utils/date-utils.ts';
import type { JobBucket } from '@base/features/jobs';
import { chartDataMessages as messages } from '@base/features/dashboard/presentation/messages/chart-data.messages.ts';
import { durationMessages } from '@base/features/dashboard/presentation/messages/duration.messages.ts';
import { heatmapMessages } from '@base/features/dashboard/presentation/messages/heatmap.messages.ts';
import { webhookMessages } from '@base/features/dashboard/presentation/messages/webhooks.messages.ts';
import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
import { weekdayNames, type WeekGrid } from './heatmap.presenter.ts';
import { bucketLabel, durationText } from './job-figures.presenter.ts';
import type { PeriodBucket } from './period.presenter.ts';
import { loadText, type LoadBar } from './runner-widget.presenter.ts';

/**
 * The values of each chart of the dashboard as a table (`data` of `Widget`): the bars show them on
 * a hover only, or not at all.
 */

/** The outcomes of the jobs in each bucket: Success rate and Runs. */
export const outcomesData = (
  buckets: readonly JobBucket[],
  bucket: PeriodBucket,
  timeZone: string,
): ChartData => ({
  columns: [
    t(messages[bucket]),
    t(widgetMessages.completed),
    t(widgetMessages.failed),
    t(widgetMessages.orphaned),
    t(widgetMessages.cancelledLegend),
  ],
  rows: buckets.map(({ start, figures: { outcomes } }) => ({
    key: start,
    label: bucketLabel(start, bucket, timeZone),
    cells: [outcomes.completed, outcomes.failed, outcomes.orphaned, outcomes.cancelled].map(count =>
      formatNumber(count),
    ),
  })),
});

export const durationsData = (
  buckets: readonly JobBucket[],
  bucket: PeriodBucket,
  timeZone: string,
): ChartData => ({
  columns: [t(messages[bucket]), t(durationMessages.p50Median), t(durationMessages.p95)],
  rows: buckets.map(({ start, figures }) => ({
    key: start,
    label: bucketLabel(start, bucket, timeZone),
    cells: [durationText(figures.p50Duration), durationText(figures.p95Duration)],
  })),
});

/** The days of the month until today. `month` is `YYYY-MM`. */
export const minutesData = (
  days: readonly { day: number; minutes: number; future: boolean }[],
  month: string,
): ChartData => ({
  columns: [t(messages.day), t(messages.minutes)],
  rows: days
    .filter(({ future }) => !future)
    .map(({ day, minutes }) => {
      const date = `${month}-${String(day).padStart(2, '0')}`;
      return {
        key: date,
        label: formatUtcDay(date),
        cells: [formatNumber(minutes, { maximumFractionDigits: 1 })],
      };
    }),
});

export const slotUsageData = (
  buckets: readonly { start: string; average: number }[],
  timeZone: string,
): ChartData => ({
  columns: [t(messages.hour), t(messages.busySlots)],
  rows: buckets.map(({ start, average }) => ({
    key: start,
    label: bucketLabel(start, 'hour', timeZone),
    cells: [formatNumber(average, { maximumFractionDigits: 1 })],
  })),
});

export const loadData = (bars: readonly LoadBar[], timeZone: string): ChartData => ({
  columns: [t(messages.hour), t(messages.cpu), t(messages.ram)],
  rows: bars.map(({ start, cpu, ram }) => ({
    key: start,
    label: bucketLabel(start, 'hour', timeZone),
    cells: [loadText(cpu), loadText(ram)],
  })),
});

/** An hour for each row: the seven weekdays fit in the width of the dialog, 24 hours do not. */
export const weekGridData = (grid: WeekGrid): ChartData => ({
  columns: [t(messages.hour), ...weekdayNames(intlLocale(), 'short')],
  rows: grid[0].map((_, hour) => ({
    key: String(hour),
    label: t(heatmapMessages.hour(hour)),
    cells: grid.map(day => formatNumber(day[hour])),
  })),
});

/** The deliveries of the webhooks in each hour: Webhooks. */
export const deliveriesData = (
  hours: readonly { start: string; delivered: number; failed: number }[],
  timeZone: string,
): ChartData => ({
  columns: [
    t(messages.hour),
    t(webhookMessages.deliveredLegend),
    t(webhookMessages.failedLegend),
  ],
  rows: hours.map(({ start, delivered, failed }) => ({
    key: start,
    label: bucketLabel(start, 'hour', timeZone),
    cells: [formatNumber(delivered), formatNumber(failed)],
  })),
});
