import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitChips } from './folded-chips.attachments.ts';

const part = (attributes: Record<string, string>, width: number) => {
  const node = document.createElement('span');
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  Object.defineProperty(node, 'offsetWidth', { value: width });
  return node;
};

/**
 * The count for a line of three chips of 100 px and "+N" of 40 px, 6 px apart, with a padding of
 * 4 px.
 */
const countIn = (clientWidth: number, slotWidth?: number) => {
  const line = document.createElement('div');
  line.style.columnGap = '6px';
  line.style.padding = '4px';
  Object.defineProperty(line, 'clientWidth', { value: clientWidth });
  line.append(...[100, 100, 100].map(width => part({ 'data-chip': '' }, width)));
  line.append(part({ 'data-more': '' }, 40));
  if (slotWidth) line.append(part({ 'data-part': 'folded-drop-slot' }, slotWidth));
  document.body.append(line);
  const onFit = vi.fn();
  const detach = fitChips(() => 9, onFit)(line);
  detach?.();
  return onFit.mock.lastCall?.[0] as number;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('fitChips', () => {
  it('does not count the padding of the line, the room of the ring, as room for the chips', () => {
    // Two chips, "+N" and their gaps take 252 px.
    expect(countIn(260)).toBe(2);
    expect(countIn(259)).toBe(1);
  });

  it('keeps the room of the slot of a drag at the end of the line too', () => {
    // The slot and its gap take 56 px more.
    expect(countIn(316, 50)).toBe(2);
    expect(countIn(315, 50)).toBe(1);
  });
});
