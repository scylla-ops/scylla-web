import { afterEach, describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip, render, textSnippet } from '@test/render.ts';
import Widget from './Widget.svelte';

/** jsdom lays out nothing: the text has `text` px, and the heading has `room` px. */
const layOut = ({ text, room }: { text: number; room: number }) => {
  Range.prototype.getBoundingClientRect = () => ({ width: text }) as DOMRect;
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(room);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly measure: (entries: ResizeObserverEntry[]) => void;
      constructor(measure: (entries: ResizeObserverEntry[]) => void) {
        this.measure = measure;
      }
      observe() {
        this.measure([]);
      }
      unobserve() {}
      disconnect() {}
    },
  );
};

describe('Widget', () => {
  describe('the title', () => {
    const observer = globalThis.ResizeObserver;
    const measure = Range.prototype.getBoundingClientRect;
    afterEach(() => {
      globalThis.ResizeObserver = observer;
      Range.prototype.getBoundingClientRect = measure;
      vi.restoreAllMocks();
    });

    it('shows whole on focus when it is cut', async () => {
      layOut({ text: 150, room: 100 });
      render(Widget, { size: 's', title: 'Run duration', children: textSnippet('2 min') });

      await userEvent.tab();
      expect(await findTooltip()).toHaveTextContent('Run duration');
    });

    it('takes no focus when it is whole', async () => {
      layOut({ text: 90, room: 100 });
      render(Widget, { size: 's', title: 'Run duration', children: textSnippet('2 min') });

      await userEvent.tab();
      expect(document.body).toHaveFocus();
    });

    it.each(['xs', 's'] as const)('has the whole line in one narrow column: %s', size => {
      render(Widget, {
        size,
        title: 'Capacity',
        meta: 'runners',
        aside: textSnippet('0 of 9 online'),
        children: textSnippet('content'),
      });

      expect(screen.getByText('runners')).toHaveClass('@max-3xl:hidden');
      expect(screen.getByText('0 of 9 online').closest('header > div')).toHaveClass(
        '@max-3xl:hidden',
      );
    });
  });

  it('is a region named by its title, with its content', () => {
    render(Widget, { size: 's', title: 'Success rate', children: textSnippet('89 %') });

    const region = screen.getByRole('region', { name: 'Success rate' });
    expect(region).toHaveTextContent('89 %');
    expect(screen.getByRole('heading', { name: 'Success rate' })).toBeInTheDocument();
  });

  it('shows the meta after the title and the aside at the end of the header', () => {
    render(Widget, {
      size: 'm',
      title: 'Needs you',
      meta: 'open now',
      aside: textSnippet('2 new'),
      children: textSnippet('content'),
    });

    const header = screen.getByRole('heading', { name: 'Needs you' }).closest('header')!;
    expect(header).toHaveTextContent('Needs you open now 2 new');
  });

  it('puts the legend of a chart under the title on the narrow grid: the title is whole', () => {
    render(Widget, {
      size: 'm',
      title: 'Jobs per day',
      legend: textSnippet('Completed'),
      children: textSnippet('content'),
    });

    expect(screen.getByRole('heading').closest('header')).toHaveClass('@max-3xl:flex-col');
    expect(document.querySelector('[data-part="widget-legend"]')).toHaveClass(
      'ml-auto',
      '@max-3xl:flex-wrap',
    );
  });

  it('takes the cells of its size on the two grids', () => {
    render(Widget, { size: 'l', title: 'Pipelines', children: textSnippet('content') });

    const region = screen.getByRole('region', { name: 'Pipelines' });
    expect(region).toHaveAttribute('data-size', 'l');
    expect(region.style.getPropertyValue('--widget-columns')).toBe('2');
    expect(region.style.getPropertyValue('--widget-rows')).toBe('4');
    expect(region.style.getPropertyValue('--widget-columns-wide')).toBe('4');
    expect(region.style.getPropertyValue('--widget-rows-wide')).toBe('4');
  });
});
