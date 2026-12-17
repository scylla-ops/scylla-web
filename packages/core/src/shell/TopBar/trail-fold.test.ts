// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { TrailItem } from './breadcrumbs.ts';
import { foldTrail, trailEntries, trailItemKey, type TrailRoom } from './trail-fold.ts';

// The job path of the mock-up: root 16, project 80, Pipelines 64, pipeline 90, Jobs 32, job 72.
const JOB = [16, 80, 64, 90, 32, 72];
// One separator of 16 px and two gaps of 10 px.
const room = (available: number, root = true): TrailRoom => ({
  joint: 36,
  button: 16,
  available,
  root,
});
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
// The width of a row of these widths, with a joint between two of them.
const rowOf = (...widths: number[]) => sum(widths) + (widths.length - 1) * 36;

describe('foldTrail', () => {
  it('shows the full path when it fits, also at the exact width', () => {
    const full = rowOf(...JOB);

    expect(foldTrail(JOB, room(full))).toEqual({ hidden: [], cutCurrent: false });
    expect(foldTrail(JOB, room(full + 100))).toEqual({ hidden: [], cutCurrent: false });
  });

  it('takes a width less than one pixel too large as a rounding, not as an overflow', () => {
    expect(foldTrail(JOB, room(rowOf(...JOB) - 0.4)).hidden).toEqual([]);
  });

  it('puts the crumbs after the root into the button one at a time, until the last two show', () => {
    const [root, , pipelines, pipeline, jobs, job] = JOB;

    expect(foldTrail(JOB, room(rowOf(root, 16, pipelines, pipeline, jobs, job))).hidden).toEqual([
      1,
    ]);
    expect(foldTrail(JOB, room(rowOf(root, 16, pipeline, jobs, job))).hidden).toEqual([1, 2]);
    expect(foldTrail(JOB, room(rowOf(root, 16, jobs, job))).hidden).toEqual([1, 2, 3]);
  });

  it('then shows the current crumb alone after the root', () => {
    const [root, , , , , job] = JOB;

    expect(foldTrail(JOB, room(rowOf(root, 16, job)))).toEqual({
      hidden: [1, 2, 3, 4],
      cutCurrent: false,
    });
  });

  it('then puts the root into the button too', () => {
    // A root as text, wider than the button.
    const widths = [120, 80, 64, 72];

    expect(foldTrail(widths, room(rowOf(16, 72)))).toEqual({
      hidden: [0, 1, 2],
      cutCurrent: false,
    });
  });

  it('cuts the current crumb when no step fits', () => {
    expect(foldTrail(JOB, room(60))).toEqual({ hidden: [0, 1, 2, 3, 4], cutCurrent: true });
  });

  it('shows a lone crumb, and cuts it when it does not fit', () => {
    expect(foldTrail([90], room(90))).toEqual({ hidden: [], cutCurrent: false });
    expect(foldTrail([90], room(40))).toEqual({ hidden: [], cutCurrent: true });
  });

  it('puts the root alone into the button for a path of two crumbs', () => {
    expect(foldTrail([120, 72], room(rowOf(16, 72)))).toEqual({ hidden: [0], cutCurrent: false });
  });

  describe('with no root', () => {
    const ADMIN = [40, 120, 60, 90];

    it('keeps no item at the left of the button', () => {
      expect(foldTrail(ADMIN, room(rowOf(16, 120, 60, 90), false)).hidden).toEqual([0]);
      expect(foldTrail(ADMIN, room(rowOf(16, 60, 90), false)).hidden).toEqual([0, 1]);
      expect(foldTrail(ADMIN, room(rowOf(16, 90), false))).toEqual({
        hidden: [0, 1, 2],
        cutCurrent: false,
      });
    });

    it('cuts the current crumb after the button when no step fits', () => {
      expect(foldTrail(ADMIN, room(50, false))).toEqual({ hidden: [0, 1, 2], cutCurrent: true });
    });

    it('cuts a lone page, with no button', () => {
      expect(foldTrail([90], room(40, false))).toEqual({ hidden: [], cutCurrent: true });
    });
  });

  it('shows the full path with no measure (no layout)', () => {
    expect(foldTrail(JOB, room(0))).toEqual({ hidden: [], cutCurrent: false });
    expect(foldTrail([0, 0, 0], room(0, false))).toEqual({ hidden: [], cutCurrent: false });
  });
});

describe('trailEntries', () => {
  const item = (label: string): TrailItem => ({ kind: 'route', label, pathname: `/${label}` });
  const trail = [item('a'), item('b'), item('c'), item('d')];

  it('gives each crumb when none is hidden', () => {
    expect(trailEntries(trail, [])).toEqual(
      trail.map((crumb, index) => ({
        kind: 'crumb',
        key: trailItemKey(crumb),
        item: crumb,
        index,
      })),
    );
  });

  it('puts the fold button at the place of the first hidden crumb, with the hidden ones in path order', () => {
    const entries = trailEntries(trail, [1, 2]);

    expect(entries.map(entry => entry.key)).toEqual([
      trailItemKey(trail[0]),
      'fold',
      trailItemKey(trail[3]),
    ]);
    expect(entries[1]).toEqual({ kind: 'fold', key: 'fold', items: [trail[1], trail[2]] });
    expect(entries[2]).toMatchObject({ index: 3 });
  });

  it('puts the fold button first when the root is hidden', () => {
    expect(trailEntries(trail, [0, 1, 2]).map(entry => entry.kind)).toEqual(['fold', 'crumb']);
  });
});
