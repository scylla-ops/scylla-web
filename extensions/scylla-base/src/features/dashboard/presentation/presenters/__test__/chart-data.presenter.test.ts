import { describe, it, expect } from 'vitest';
import { formatUtcDay } from '@shared/utils/date-utils.ts';
import type { JobBucket, JobFigures } from '@base/features/jobs';
import {
  durationsData,
  loadData,
  minutesData,
  outcomesData,
  slotUsageData,
  weekGridData,
} from '../chart-data.presenter.ts';

const bucket = (start: string, overrides: Partial<JobFigures> = {}): JobBucket => ({
  start,
  figures: {
    created: 0,
    outcomes: { completed: 0, failed: 0, cancelled: 0, orphaned: 0 },
    p50Duration: null,
    p95Duration: null,
    p50Queue: null,
    p95Queue: null,
    runTime: 0,
    ...overrides,
  },
});

const DAY = '2026-07-14T00:00:00.000Z';

describe('the tables of the charts', () => {
  it('gives each outcome under its own header', () => {
    const outcomes = { completed: 5, failed: 2, orphaned: 1, cancelled: 3 };
    const { columns, rows } = outcomesData([bucket(DAY, { outcomes })], 'day', 'UTC');

    expect(columns).toEqual(['Day', 'Completed', 'Failed', 'Orphaned', 'Cancelled']);
    expect(rows).toEqual([{ key: DAY, label: formatUtcDay('2026-07-14'), cells: ['5', '2', '1', '3'] }]);
  });

  it('names the row header after the bucket of the period', () => {
    expect(outcomesData([], 'hour', 'UTC').columns[0]).toBe('Hour');
    expect(outcomesData([], 'week', 'UTC').columns[0]).toBe('Week');
  });

  it('gives the hours in the time zone of the dashboard', () => {
    const [row] = slotUsageData([{ start: DAY, average: 1.25 }], 'Europe/Paris').rows;
    expect(row.label).toBe('02:00');
  });

  it('keeps a bucket with no value: a gap of the chart is a dash', () => {
    expect(durationsData([bucket(DAY)], 'day', 'UTC').rows[0].cells).toEqual(['–', '–']);
    expect(loadData([{ start: DAY, cpu: null, ram: 40 }], 'UTC').rows[0].cells).toEqual(['–', '40%']);
  });

  it('leaves out the days of the month that are not here yet', () => {
    const days = [
      { day: 1, minutes: 12.34, future: false },
      { day: 2, minutes: 0, future: true },
    ];
    expect(minutesData(days, '2026-07').rows).toEqual([
      { key: '2026-07-01', label: formatUtcDay('2026-07-01'), cells: ['12.3'] },
    ]);
  });

  it('puts the hours of the heatmap in rows and the weekdays in columns', () => {
    const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    grid[2][9] = 4;
    const { columns, rows } = weekGridData(grid);

    expect(columns).toHaveLength(8);
    expect(rows).toHaveLength(24);
    expect(rows[9].cells).toEqual(['0', '0', '4', '0', '0', '0', '0']);
  });
});
