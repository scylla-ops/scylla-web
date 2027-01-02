import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { keepFocusInPage } from '@scylla/ui';
import { render } from '@test/render.ts';
import NodeArtifactsField from './NodeArtifactsField.fixture.svelte';

const paths = () => screen.queryAllByRole<HTMLInputElement>('textbox').map(field => field.value);
const path = (position: number) => screen.getByRole('textbox', { name: `Path ${position}` });
const bin = (position: number) =>
  screen.getByRole('button', { name: `Remove path ${position}` });
const add = () => screen.getByRole('button', { name: 'Add a path' });

// The core installs it one time in the application.
let stopKeepingFocus: () => void;
beforeEach(() => {
  stopKeepingFocus = keepFocusInPage(document);
});
afterEach(() => stopKeepingFocus());

describe('NodeArtifactsField', () => {
  it('names and describes the list of the paths, and takes no focus when it opens', () => {
    render(NodeArtifactsField, { artifacts: ['dist'] });

    expect(screen.getByRole('group', { name: 'Files to keep' })).toHaveAccessibleDescription(
      /from the folder of the job, not from the working directory/,
    );
    expect(document.body).toHaveFocus();
  });

  it('adds a blank row that takes the focus', async () => {
    render(NodeArtifactsField, { artifacts: ['dist'] });

    await userEvent.click(add());
    expect(path(2)).toHaveFocus();
    await userEvent.keyboard('reports/**');

    expect(paths()).toEqual(['dist', 'reports/**']);
  });

  it('says what is wrong in a path as it is typed, and keeps the text', async () => {
    render(NodeArtifactsField, { artifacts: ['dist'] });

    await userEvent.type(path(1), '/../..');

    expect(path(1)).toHaveValue('dist/../..');
    expect(path(1)).toBeInvalid();
    expect(path(1)).toHaveAccessibleDescription(
      'The path cannot leave the folder of the job: remove "..".',
    );
  });

  it('marks the second of two equal paths, and no blank row', async () => {
    render(NodeArtifactsField, { artifacts: ['dist', 'dist/'] });
    await userEvent.click(add());
    await userEvent.click(add());

    expect(path(1)).toBeValid();
    expect(path(2)).toHaveAccessibleDescription('This path is already in the list.');
    expect(path(3)).toBeValid();
    expect(path(4)).toBeValid();
  });

  it('gives the focus to the bin that takes the place of the removed one, else to "Add a path"', async () => {
    render(NodeArtifactsField, { artifacts: ['a', 'b'] });

    await userEvent.click(bin(1));
    expect(paths()).toEqual(['b']);
    expect(bin(1)).toHaveFocus();

    await userEvent.click(bin(1));
    expect(paths()).toEqual([]);
    await waitFor(() => expect(add()).toHaveFocus());
  });

  it('stops at 20 paths, and says why', async () => {
    render(NodeArtifactsField, { artifacts: Array.from({ length: 20 }, (_, i) => `f${i}`) });

    expect(add()).toHaveAttribute('aria-disabled', 'true');
    expect(add()).toHaveAccessibleDescription('A node has 20 paths at most.');
    await userEvent.click(add());

    expect(paths()).toHaveLength(20);
  });
});
