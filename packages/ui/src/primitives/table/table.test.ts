import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import TableFixture from './table.fixture.svelte';

const row = () => screen.getAllByRole('row')[1];

describe('Table', () => {
  it('keeps the inset design by default: row gap, header pill, cell padding, row hover', () => {
    render(TableFixture);

    expect(screen.getByRole('table', { name: 'Runs' })).toHaveAttribute('data-density', 'default');
    expect(screen.getByRole('table', { name: 'Runs' })).toHaveClass('border-spacing-y-0.5');
    expect(screen.getByRole('columnheader', { name: 'Pipeline' })).toHaveClass('h-8', 'bg-muted');
    expect(screen.getByRole('cell', { name: 'build' })).toHaveClass('px-4', 'whitespace-nowrap');
    expect(row()).toHaveClass('cursor-pointer');
  });

  describe('compact', () => {
    it('has no row gap, no header pill, no cell padding and no row hover', () => {
      render(TableFixture, { density: 'compact' });

      const table = screen.getByRole('table', { name: 'Runs' });
      expect(table).toHaveAttribute('data-density', 'compact');
      for (const name of ['border-spacing-y-0.5', '-my-0.5']) expect(table).not.toHaveClass(name);
      const head = screen.getByRole('columnheader', { name: 'Pipeline' });
      expect(head).toHaveClass('text-xs', 'text-muted-foreground');
      for (const name of ['h-8', 'bg-muted', 'px-4']) expect(head).not.toHaveClass(name);
      const cell = screen.getByRole('cell', { name: 'build' });
      for (const name of ['px-4', 'py-2.5', 'whitespace-nowrap', 'first:rounded-l-[10px]']) {
        expect(cell).not.toHaveClass(name);
      }
      expect(row()).not.toHaveClass('cursor-pointer');
    });

    it('lets a class of the caller win: the row height and the spacing stay', () => {
      render(TableFixture, { density: 'compact' });

      expect(row()).toHaveClass('h-[26px]');
      expect(screen.getByRole('columnheader', { name: 'Runs' })).toHaveClass('pb-1.5');
      expect(screen.getByRole('cell', { name: '128' })).toHaveClass('pr-2');
    });
  });
});
