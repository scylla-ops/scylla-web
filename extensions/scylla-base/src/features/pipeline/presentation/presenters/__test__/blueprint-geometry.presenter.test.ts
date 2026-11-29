// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { FREE_SPOT_GAP, linkDropPoint, nearestFreeSpot } from '../blueprint-geometry.presenter.ts';

type Connection = Parameters<typeof linkDropPoint>[0];

/** The fields `linkDropPoint` reads, from a link in progress. */
const pulling = (handle: 'source' | 'target', toNode: object | null): Connection =>
  ({
    inProgress: true,
    fromHandle: { type: handle },
    to: { x: 300, y: 120 },
    toNode,
  }) as unknown as Connection;

describe('linkDropPoint', () => {
  it('is the pointer while a link from an output is over empty canvas', () => {
    expect(linkDropPoint(pulling('source', null))).toEqual({ x: 300, y: 120 });
  });

  it('is nothing over a node: the link connects to it, it creates no node', () => {
    expect(linkDropPoint(pulling('source', { id: 'build' }))).toBeNull();
  });

  it('is nothing for a link pulled from an input, or with no link', () => {
    expect(linkDropPoint(pulling('target', null))).toBeNull();
    expect(linkDropPoint({ inProgress: false } as unknown as Connection)).toBeNull();
  });
});

describe('nearestFreeSpot', () => {
  const size = { width: 100, height: 50 };
  const node = { x: 0, y: 0, width: 100, height: 50 };

  it('keeps a free position', () => {
    expect(nearestFreeSpot([node], { x: 300, y: 0 }, size)).toEqual({ x: 300, y: 0 });
  });

  it('moves a position on a node to the nearest free spot, with a gap', () => {
    const spot = nearestFreeSpot([node], { x: 10, y: 30 }, size);
    const clear =
      spot.x >= 100 + FREE_SPOT_GAP ||
      spot.x + size.width <= -FREE_SPOT_GAP ||
      spot.y >= 50 + FREE_SPOT_GAP ||
      spot.y + size.height <= -FREE_SPOT_GAP;
    expect(clear).toBe(true);
    expect(Math.hypot(spot.x - 10, spot.y - 30)).toBeLessThan(70);
  });

  it('goes around several nodes', () => {
    const row = [0, 116, 232].map(x => ({ ...node, x }));
    const spot = nearestFreeSpot(row, { x: 120, y: 5 }, size);
    expect(
      row.some(
        other => spot.x < other.x + 100 && other.x < spot.x + 100 && spot.y < 50 && spot.y + 50 > 0,
      ),
    ).toBe(false);
  });
});
