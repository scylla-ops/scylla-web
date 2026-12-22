import { describe, it, expect } from 'vitest';
import { createDialogTarget } from '../dialog-target.state.svelte.ts';

describe('createDialogTarget', () => {
  it('has no item before the first opening', () => {
    const target = createDialogTarget<string>();

    expect(target.current).toBeNull();
    expect(target.shown).toBeNull();
  });

  it('keeps the item for the texts when the dialog closes, and gives none to the action', () => {
    const target = createDialogTarget<string>();

    target.open('ada');
    expect(target.current).toBe('ada');
    target.close();

    expect(target.current).toBeNull();
    expect(target.shown).toBe('ada');
  });

  it('takes the next item at the next opening', () => {
    const target = createDialogTarget<string>();

    target.open('ada');
    target.close();
    target.open('grace');

    expect(target.current).toBe('grace');
    expect(target.shown).toBe('grace');
  });
});
