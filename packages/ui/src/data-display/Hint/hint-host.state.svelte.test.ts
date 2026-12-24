import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { HintHostState } from './hint-host.state.svelte.ts';

afterEach(() => {
  document.body.replaceChildren();
});

it('closes when the focused element goes away while the page renders', async () => {
  const button = document.createElement('button');
  button.dataset.hint = 'What the icon means';
  document.body.append(button);
  const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
  window.addEventListener('error', failed);
  const host = new HintHostState('hint');

  const cleanup = $effect.root(() => {
    $effect(host.listen);
    flushSync();
    host.open = true;

    // The browser sends `focusout` during the removal, and Svelte refuses a write inside a derived.
    const rendered = $derived.by(() =>
      button.dispatchEvent(new FocusEvent('focusout', { bubbles: true })),
    );
    expect(rendered).toBe(true);
  });
  await Promise.resolve();

  expect(failed).not.toHaveBeenCalled();
  expect(host.open).toBe(false);
  cleanup();
  window.removeEventListener('error', failed);
});
