import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListIcon from '@lucide/svelte/icons/list';
import { render } from '@test/render.ts';
import SegmentedControlFixture from './SegmentedControl.fixture.svelte';
import type { SegmentedOption } from './segmented-control.ts';
import { REDUCED_MS, SETTLE, STRETCH_MS, type Box } from './thumb-motion.ts';
import { ENTER_MS } from '../../motion/enter.ts';

const OPTIONS: SegmentedOption[] = [
  { value: 'all', label: 'All', count: 3 },
  { value: 'online', label: 'Online', count: 2, dot: { color: 'text-success', pulse: true } },
  { value: 'offline', label: 'Offline', count: 0 },
];

const BOXES: Record<string, Box> = {
  all: { x: 3, y: 3, width: 48, height: 28 },
  online: { x: 53, y: 3, width: 80, height: 28 },
  offline: { x: 135, y: 3, width: 76, height: 28 },
};

const OFFSETS = {
  offsetLeft: 'x',
  offsetTop: 'y',
  offsetWidth: 'width',
  offsetHeight: 'height',
} as const;

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

const thumb = () => document.querySelector<HTMLElement>('[data-part="segmented-thumb"]')!;

const thumbBox = (): Box => ({
  x: parseFloat(thumb().style.left),
  y: parseFloat(thumb().style.top),
  width: parseFloat(thumb().style.width),
  height: parseFloat(thumb().style.height),
});

const lastMove = () => {
  const animate = vi.mocked(Element.prototype.animate).mock;
  const moves = animate.calls.filter((_, i) => animate.contexts[i] === thumb());
  return moves.at(-1) ?? null;
};

beforeEach(() => {
  for (const [property, key] of Object.entries(OFFSETS)) {
    vi.spyOn(HTMLElement.prototype, property as keyof typeof OFFSETS, 'get').mockImplementation(
      function (this: HTMLElement) {
        return BOXES[this.dataset.value ?? '']?.[key] ?? 0;
      },
    );
  }
});

afterEach(() => vi.restoreAllMocks());

describe('SegmentedControl', () => {
  it('is a group of radios, each named by its label and its count', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'All 3' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Online 2' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Offline 0' })).not.toBeChecked();
  });

  it('selects a segment on a click, and keeps it on a second click', async () => {
    const onChange = vi.fn();
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all', onChange });

    await userEvent.click(screen.getByRole('radio', { name: 'Online 2' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Online 2' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('online');
    expect(screen.getByRole('radio', { name: 'Online 2' })).toBeChecked();
  });

  it('moves between the segments with the arrow keys', async () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');

    expect(screen.getByRole('radio', { name: 'Offline 0' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Offline 0' })).toBeChecked();
  });

  it('keeps the label of an icon-only segment as its name and its tooltip', () => {
    const options: SegmentedOption[] = [
      { value: 'list', label: 'List', icon: ListIcon },
      { value: 'plain', label: 'Plain' },
    ];
    render(SegmentedControlFixture, { options, initial: 'list', iconOnly: true });

    expect(screen.getByRole('radio', { name: 'List' })).toHaveAttribute('data-hint', 'List');
    // A segment with no icon keeps its label on screen: it needs no tooltip.
    expect(screen.getByRole('radio', { name: 'Plain' })).not.toHaveAttribute('data-hint');
  });

  describe('a label that comes back', () => {
    const options: SegmentedOption[] = [{ value: 'list', label: 'List', icon: ListIcon }];
    /**
     * The animations of the label. Svelte first holds the first frame for the delay of the
     * transition, then plays it: each step is finished, so the next one starts.
     */
    const labelMoves = () => {
      const label = within(screen.getByRole('radio', { name: 'List' })).getByText('List');
      const animate = vi.mocked(Element.prototype.animate).mock;
      const ofLabel = () =>
        animate.contexts.flatMap((context, i) => (context === label ? [i] : []));
      let finished = 0;
      while (ofLabel().length > finished) {
        const index = ofLabel()[finished];
        (animate.results[index].value as Animation).finish();
        finished += 1;
      }
      return ofLabel().map(index => animate.calls[index]);
    };

    it('fades in, and only its opacity moves', async () => {
      const { rerender } = render(SegmentedControlFixture, {
        options,
        initial: 'list',
        iconOnly: true,
      });

      await rerender({ iconOnly: false });

      const fadeIn = labelMoves().at(-1);
      expect(fadeIn).toBeDefined();
      const [keyframes, timing] = fadeIn!;
      expect(timing).toMatchObject({ duration: ENTER_MS });
      for (const frame of keyframes as Keyframe[]) {
        expect(Object.keys(frame).filter(key => key !== 'offset')).toEqual(['opacity']);
      }
    });

    it('does not move at the first render', () => {
      render(SegmentedControlFixture, { options, initial: 'list' });

      expect(labelMoves()).toHaveLength(0);
    });

    it('shows at once with reduced motion', async () => {
      setReducedMotion(true);
      const { rerender } = render(SegmentedControlFixture, {
        options,
        initial: 'list',
        iconOnly: true,
      });

      await rerender({ iconOnly: false });

      for (const [, timing] of labelMoves()) expect(timing).toMatchObject({ duration: 0 });
    });
  });

  it('gives no tooltip to a segment that shows its label', () => {
    const options: SegmentedOption[] = [{ value: 'list', label: 'List', icon: ListIcon }];
    render(SegmentedControlFixture, { options, initial: 'list' });

    expect(screen.getByRole('radio', { name: 'List' })).not.toHaveAttribute('data-hint');
  });

  it('fades a segment with a count of 0 only while it is not selected', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    expect(screen.getByRole('radio', { name: 'Offline 0' })).toHaveClass(
      'data-[state=off]:opacity-45',
    );
    expect(screen.getByRole('radio', { name: 'Online 2' })).not.toHaveClass(
      'data-[state=off]:opacity-45',
    );
  });

  it('stops the fade of a segment with a count of 0 on keyboard focus', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    // A faded focus ring does not have enough contrast.
    expect(screen.getByRole('radio', { name: 'Offline 0' })).toHaveClass(
      'data-[state=off]:focus-visible:opacity-100',
    );
  });

  it('puts the thumb under the selected segment, with no move on the first render', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'online' });

    expect(thumbBox()).toEqual(BOXES.online);
    expect(lastMove()).toBeNull();
  });

  it('stretches the thumb to the new segment, then lets it settle there', async () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    await userEvent.click(screen.getByRole('radio', { name: 'Offline 0' }));

    expect(thumbBox()).toEqual(BOXES.offline);
    const [keyframes, options] = lastMove()!;
    expect(options).toEqual({ duration: STRETCH_MS + SETTLE.duration });
    const frames = keyframes as Keyframe[];
    expect(frames[0]).toMatchObject({ left: '3px', width: '48px' });
    expect(frames.at(-1)).toMatchObject({ left: '135px', width: '76px', offset: 1 });
  });

  it('moves the thumb in a short slide when the user asks for less motion', async () => {
    setReducedMotion(true);
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    await userEvent.click(screen.getByRole('radio', { name: 'Online 2' }));

    expect(lastMove()![1]).toEqual({ duration: REDUCED_MS });
  });

  it('keeps the name of a segment on its new count while the old one rolls away', async () => {
    const { rerender } = render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });

    await rerender({
      options: OPTIONS.map(option =>
        option.value === 'online' ? { ...option, count: 3 } : option,
      ),
    });

    const online = screen.getByRole('radio', { name: 'Online 3' });
    expect(online.querySelector('[data-part="segmented-count"]')).toHaveTextContent('23');
  });

  it('keeps a track of 2 px in each size, thus 32 px and 28 px high', async () => {
    const { rerender } = render(SegmentedControlFixture, { options: OPTIONS, initial: 'all' });
    expect(screen.getByRole('group', { name: 'Status' })).toHaveClass('p-0.5');

    await rerender({ size: 'sm' });
    expect(screen.getByRole('group', { name: 'Status' })).toHaveClass('p-0.5');
  });

  it('gives the count chip of a small control the height of its label line', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all', size: 'sm' });

    const chip = screen
      .getByRole('radio', { name: 'All 3' })
      .querySelector('[data-part="segmented-count"]');
    expect(chip).toHaveClass('h-4', 'min-w-4', 'px-1');
    expect(chip).not.toHaveClass('h-[18px]');
  });

  describe('a reserved count', () => {
    it('keeps the room of the chip, invisible, while the count is not there', () => {
      const options: SegmentedOption[] = [
        { value: 'all', label: 'All', reserveCount: 99 },
        { value: 'open', label: 'Open' },
      ];
      render(SegmentedControlFixture, { options, initial: 'all' });

      // No count yet: the name of the radio has no number.
      const all = screen.getByRole('radio', { name: 'All' });
      const chip = all.querySelector('[data-part="segmented-count"]');
      expect(chip).toHaveClass('invisible');
      expect(chip).toHaveTextContent('99');
      // The paddings are those of a segment with a count, thus the count moves nothing.
      expect(all).toHaveClass('pl-2.5', 'pr-1.5');
      expect(screen.getByRole('radio', { name: 'Open' })).toHaveClass('pl-3', 'pr-3');
    });

    it('holds an invisible copy of the reserved number beside the count', () => {
      const options: SegmentedOption[] = [
        { value: 'all', label: 'All', count: 3, reserveCount: 99 },
      ];
      render(SegmentedControlFixture, { options, initial: 'all' });

      const chip = screen
        .getByRole('radio', { name: 'All 3' })
        .querySelector<HTMLElement>('[data-part="segmented-count"]')!;
      expect(chip).not.toHaveClass('invisible');
      expect(within(chip).getByText('99')).toHaveClass('invisible', 'col-start-1', 'row-start-1');
      expect(within(chip).getByText('3')).toHaveClass('col-start-1', 'row-start-1');
    });
  });

  it('spreads the segments over the full width in equal columns with fill', () => {
    render(SegmentedControlFixture, { options: OPTIONS, initial: 'all', fill: true });

    expect(screen.getByRole('group', { name: 'Status' })).toHaveClass(
      'grid',
      'w-full',
      'auto-cols-fr',
      'grid-flow-col',
    );
  });
});
