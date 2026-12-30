import { afterEach, describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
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

    it.each(['xs', 's', 'm', 'l'] as const)('takes its room before the two others: %s', size => {
      render(Widget, {
        size,
        title: 'Capacity',
        meta: 'runners',
        aside: textSnippet('0/9 online'),
        children: textSnippet('content'),
      });

      // A part with no room wraps to a line that the clip hides: it is whole or absent, never cut.
      const line = document.querySelector('[data-slot="widget-header-line"]');
      expect(line).toHaveClass('flex-wrap', 'overflow-clip');
      expect(screen.getByText('runners')).toHaveClass('whitespace-nowrap');
      expect(screen.getByText('runners').parentElement).toHaveClass('flex-wrap', 'overflow-clip');
      expect(document.querySelector('[data-part="widget-aside"]')).toHaveTextContent('0/9 online');
      expect(screen.getByRole('heading')).toHaveClass('truncate');
    });
  });

  it('shows the short title of `xs` on the narrow grid, and keeps its whole name', () => {
    const props = { title: 'Success rate', shortTitle: 'Success', children: textSnippet('98 %') };
    const { unmount } = render(Widget, { ...props, size: 'xs' });

    expect(screen.getByRole('region', { name: 'Success rate' })).toBeInTheDocument();
    expect(screen.getByText('Success')).toHaveClass('@3xl:hidden');
    unmount();

    render(Widget, { ...props, size: 's' });
    expect(screen.queryByText('Success')).not.toBeInTheDocument();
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

  it('puts the legend of a chart under the title when it has no room: no color loses its name', () => {
    render(Widget, {
      size: 'm',
      title: 'Jobs per day',
      legend: textSnippet('Completed'),
      children: textSnippet('content'),
    });

    const line = document.querySelector('[data-slot="widget-header-line"]');
    expect(line).toHaveClass('flex-wrap');
    expect(line).not.toHaveClass('overflow-clip');
    expect(document.querySelector('[data-part="widget-legend"]')).toHaveClass('flex-wrap');
  });

  it('keeps the control of the header on the screen, out of the part that can go away', () => {
    render(Widget, {
      size: 'm',
      title: 'Build and deploy the production site',
      meta: '14 days',
      action: textSnippet('Run'),
      children: textSnippet('content'),
    });

    const action = document.querySelector('[data-part="widget-action"]')!;
    expect(action).toHaveTextContent('Run');
    expect(action).toHaveClass('shrink-0');
    expect(action.closest('[data-slot="widget-header-line"]')).toBeNull();
    expect(screen.getByRole('heading')).toHaveClass('truncate');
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

  describe('the data of its chart', () => {
    const data = {
      columns: ['Day', 'Completed', 'Failed'],
      rows: [
        { key: '2026-12-01', label: 'Mon 1 Dec', cells: ['12', '2'] },
        { key: '2026-12-02', label: 'Tue 2 Dec', cells: ['9', '0'] },
      ],
      description: 'Last 14 days',
    };

    it('opens the values of the chart in a table, from a button that the keyboard reaches', async () => {
      const user = userEvent.setup();
      render(Widget, { size: 'm', title: 'Runs', data, children: textSnippet('bars') });

      await user.tab();
      const button = screen.getByRole('button', { name: 'Show the data of Runs as a table' });
      expect(button).toHaveFocus();
      await user.keyboard('{Enter}');

      const table = await screen.findByRole('table', { name: 'Data of Runs' });
      expect(screen.getByRole('dialog', { name: 'Data of Runs' })).toHaveAccessibleDescription(
        'Last 14 days',
      );
      expect(
        [...table.querySelectorAll('th[scope="col"]')].map(header => header.textContent.trim()),
      ).toEqual(['Day', 'Completed', 'Failed']);
      expect(screen.getByRole('rowheader', { name: 'Mon 1 Dec' })).toBeInTheDocument();
      const first = within(screen.getAllByRole('row')[1]);
      expect(first.getAllByRole('cell').map(cell => cell.textContent.trim())).toEqual(['12', '2']);
    });

    it('opens the table from the small chart in xs, where the header has no room', async () => {
      const user = userEvent.setup();
      render(Widget, {
        size: 'xs',
        title: 'Runs',
        data,
        side: textSnippet('bars'),
        children: textSnippet('1'),
      });

      await user.click(screen.getByRole('button', { name: 'Show the data of Runs as a table' }));
      expect(await screen.findByRole('table', { name: 'Data of Runs' })).toBeInTheDocument();
    });

    it('has no button in xs with no small chart, nor with a header that does not show', () => {
      const { unmount } = render(Widget, { size: 'xs', title: 'Runs', data, children: textSnippet('1') });
      expect(screen.queryByRole('button', { name: /as a table/ })).not.toBeInTheDocument();
      unmount();

      render(Widget, { size: 'm', title: 'Runs', bare: true, data, children: textSnippet('1') });
      expect(screen.queryByRole('button', { name: /as a table/ })).not.toBeInTheDocument();
    });
  });
});
