import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import type { FragmentFlowNodeData } from '@base/features/pipeline/presentation/mappers/blueprint-flow.mapper.ts';
import FragmentInspector from './FragmentInspector.svelte';

const base = {
  blockId: 'rust-ci',
  block: {
    link: { blockId: 'rust-ci', fragmentId: 'f1', version: 1, values: {}, nodeIds: [] },
    nodes: [],
  } as unknown as FragmentFlowNodeData,
  fragment: undefined,
  loading: false,
  failure: undefined,
  workspaceName: 'Acme',
  onChange: vi.fn(),
  onDetach: vi.fn(),
  onRemove: vi.fn(),
  onClose: vi.fn(),
};
const GONE = 'This fragment is no longer in the library.';

describe('FragmentInspector with no fragment', () => {
  it('says that the fragment is gone only when the library is there', () => {
    render(FragmentInspector, base);

    expect(screen.getByText(GONE)).toBeInTheDocument();
  });

  it('waits for a library that loads', () => {
    render(FragmentInspector, { ...base, loading: true });

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText(GONE)).not.toBeInTheDocument();
  });

  it('shows the failure of a library that did not load', () => {
    const failure = {
      message: 'The library could not be loaded.',
      retrying: false,
      onRetry: vi.fn(),
    };
    render(FragmentInspector, { ...base, failure });

    expect(screen.getByRole('alert')).toHaveTextContent('The library could not be loaded.');
    expect(screen.queryByText(GONE)).not.toBeInTheDocument();
  });
});
