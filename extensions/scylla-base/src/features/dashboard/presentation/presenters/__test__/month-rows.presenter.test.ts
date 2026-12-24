import { describe, expect, it } from 'vitest';
import { monthRows } from '../month-rows.presenter.ts';

const project = (name: string, seconds: number) => ({
  name,
  seconds,
  minutes: Math.round(seconds / 60),
});
const names = (rows: readonly { name: string }[]) => rows.map(row => row.name);

describe('monthRows', () => {
  const projects = [project('a', 600), project('b', 300), project('c', 180), project('d', 60)];

  it('has no last row when each project has its own', () => {
    expect(monthRows(projects, 1140, 4)).toEqual({ rows: projects, others: null });
  });

  it('puts the projects with no row in the last one, so that the rows give the total', () => {
    const { rows, others } = monthRows(projects, 1140, 3);

    expect(names(rows)).toEqual(['a', 'b']);
    expect(others).toEqual({ count: 2, minutes: 4 });
    expect(rows.reduce((sum, row) => sum + row.minutes, others!.minutes)).toBe(1140 / 60);
  });

  it('gives the time that no project of the answer has, with no number of projects', () => {
    const { rows, others } = monthRows(projects, 1140 + 720, 5);

    expect(names(rows)).toEqual(['a', 'b', 'c', 'd']);
    expect(others).toEqual({ count: 0, minutes: 12 });
  });

  it('leaves out a difference that is only the rounding', () => {
    expect(monthRows(projects, 1170, 4).others).toBeNull();
  });
});
