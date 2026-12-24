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

    expect(foldTrail(JOB, room(full))).toEqual({ hidden: [] });
    expect(foldTrail(JOB, room(full + 100))).toEqual({ hidden: [] });
  });

  it('folds a path that is less than one pixel too large, thus no label is cut by a fraction', () => {
    expect(foldTrail(JOB, room(rowOf(...JOB) - 0.27)).hidden).toEqual([1]);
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

    expect(foldTrail(JOB, room(rowOf(root, 16, job)))).toEqual({ hidden: [1, 2, 3, 4] });
  });

  it('then puts the root into the button too', () => {
    // A root as text, wider than the button.
    const widths = [120, 80, 64, 72];

    expect(foldTrail(widths, room(rowOf(16, 72)))).toEqual({ hidden: [0, 1, 2] });
  });

  it('cuts the current crumb when no step fits, while it keeps 32 px', () => {
    expect(foldTrail(JOB, room(rowOf(16, 32)))).toEqual({ hidden: [0, 1, 2, 3, 4] });
    expect(foldTrail(JOB, room(rowOf(16, 40)))).toEqual({ hidden: [0, 1, 2, 3, 4] });
  });

  it('shows the fold button alone when the cut current crumb gets less than 32 px', () => {
    expect(foldTrail(JOB, room(rowOf(16, 31.5)))).toEqual({ hidden: [0, 1, 2, 3, 4, 5] });
    expect(foldTrail(JOB, room(rowOf(16)))).toEqual({ hidden: [0, 1, 2, 3, 4, 5] });
  });

  it('keeps a current crumb that is narrower than 32 px while it is full', () => {
    expect(foldTrail([16, 80, 20], room(rowOf(16, 20)))).toEqual({ hidden: [0, 1] });
    expect(foldTrail([16, 80, 20], room(rowOf(16, 19)))).toEqual({ hidden: [0, 1, 2] });
  });

  it('shows the fold button alone in a row of 0 px, as a row that is too narrow', () => {
    expect(foldTrail(JOB, room(0))).toEqual({ hidden: [0, 1, 2, 3, 4, 5] });
  });

  it('shows a lone crumb, cuts it, and puts it into the button below 32 px', () => {
    expect(foldTrail([90], room(90))).toEqual({ hidden: [] });
    expect(foldTrail([90], room(40))).toEqual({ hidden: [] });
    expect(foldTrail([90], room(30))).toEqual({ hidden: [0] });
  });

  describe('with two crumbs', () => {
    it('keeps the root and cuts the current crumb: the button would gain no room', () => {
      expect(foldTrail([16, 72], room(rowOf(16, 72)))).toEqual({ hidden: [] });
      expect(foldTrail([16, 72], room(rowOf(16, 40)))).toEqual({ hidden: [] });
      expect(foldTrail([120, 72], room(rowOf(120, 32)))).toEqual({ hidden: [] });
    });

    it('shows the fold button alone when the current crumb gets less than 32 px', () => {
      expect(foldTrail([16, 72], room(rowOf(16, 31)))).toEqual({ hidden: [0, 1] });
    });
  });

  describe('with no root', () => {
    const ADMIN = [40, 120, 60, 90];

    it('keeps no item at the left of the button', () => {
      expect(foldTrail(ADMIN, room(rowOf(16, 120, 60, 90), false)).hidden).toEqual([0]);
      expect(foldTrail(ADMIN, room(rowOf(16, 60, 90), false)).hidden).toEqual([0, 1]);
      expect(foldTrail(ADMIN, room(rowOf(16, 90), false))).toEqual({ hidden: [0, 1, 2] });
    });

    it('cuts the current crumb after the button when no step fits', () => {
      expect(foldTrail(ADMIN, room(rowOf(16, 40), false))).toEqual({ hidden: [0, 1, 2] });
    });

    it('shows the fold button alone when the current crumb gets less than 32 px', () => {
      expect(foldTrail(ADMIN, room(50, false))).toEqual({ hidden: [0, 1, 2, 3] });
    });

    it('keeps the step of the button and the current crumb with two crumbs', () => {
      expect(foldTrail([120, 90], room(rowOf(16, 90), false))).toEqual({ hidden: [0] });
    });

    it('cuts a lone page, with no button', () => {
      expect(foldTrail([90], room(40, false))).toEqual({ hidden: [] });
    });
  });

  it('shows the full path with no measure (no layout): the crumbs have no width', () => {
    expect(foldTrail([0, 0, 0, 0, 0, 0], room(0))).toEqual({ hidden: [] });
    expect(foldTrail([0, 0, 0], room(0, false))).toEqual({ hidden: [] });
  });
});

describe('foldTrail with a button that always shows', () => {
  const always = (available: number, root = true): TrailRoom => ({ ...room(available, root), always: true });

  it('hides one level also when the full path fits, then folds as the others', () => {
    expect(foldTrail(JOB, always(2000)).hidden).toEqual([1]);
    expect(foldTrail([16, 80, 72], always(2000)).hidden).toEqual([1]);
    expect(foldTrail([40, 120, 60], always(2000, false)).hidden).toEqual([0]);
    expect(foldTrail(JOB, always(rowOf(16, 16, 72))).hidden).toEqual([1, 2, 3, 4]);
    expect(foldTrail(JOB, always(0)).hidden).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('shows with no measure too: its menu holds an action', () => {
    expect(foldTrail([0, 0, 0], always(0)).hidden).toEqual([1]);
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

  it('makes one fold button when a crumb in the middle of the hidden run is not hidden', () => {
    // A label that changes in the hidden run: its new key is not in the hidden keys yet.
    const entries = trailEntries(trail, [0, 2]);

    expect(entries.map(entry => entry.key)).toEqual(['fold', trailItemKey(trail[3])]);
    expect(entries[0]).toEqual({
      kind: 'fold',
      key: 'fold',
      items: [trail[0], trail[1], trail[2]],
    });
  });

  it('puts each crumb into the button when the row is the button alone', () => {
    expect(trailEntries(trail, [0, 1, 2, 3])).toEqual([
      { kind: 'fold', key: 'fold', items: trail },
    ]);
  });
});
