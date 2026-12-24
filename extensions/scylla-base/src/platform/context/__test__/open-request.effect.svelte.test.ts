import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { navigateTo } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { onOpenRequest } from '../open-request.effect.svelte.ts';

const PAGE = '/acme/apps';

let navigator: ReturnType<typeof installTestNavigator>;
let stop = () => {};

afterEach(() => {
  stop();
  navigator.restore();
});

const listen = (open: () => void) => {
  stop = $effect.root(() => onOpenRequest('add', open));
  flushSync();
};

describe('onOpenRequest', () => {
  it('opens the form of the URL, and takes its parameter away in the same history entry', () => {
    navigator = installTestNavigator({ pathname: PAGE, search: '?add&group=g-1' });
    const open = vi.fn();
    listen(open);

    expect(open).toHaveBeenCalledOnce();
    expect(navigator.navigate).toHaveBeenCalledExactlyOnceWith(`${PAGE}?group=g-1`, {
      replace: true,
    });
  });

  it('opens the form again on a second press on the same page', () => {
    navigator = installTestNavigator({ pathname: PAGE });
    const open = vi.fn();
    listen(open);
    expect(open).not.toHaveBeenCalled();

    for (const times of [1, 2]) {
      navigateTo(`${PAGE}?add`);
      flushSync();
      expect(open).toHaveBeenCalledTimes(times);
    }
    expect(navigator.navigate).toHaveBeenLastCalledWith(PAGE, { replace: true });
  });

  it('leaves the request of the next page to that page', () => {
    const url = new SvelteMap([['pathname', PAGE]]);
    navigator = installTestNavigator({ pathname: () => url.get('pathname') ?? '' });
    const open = vi.fn();
    listen(open);

    url.set('pathname', '/acme/access/members');
    navigateTo('/acme/access/members?add');
    flushSync();

    expect(open).not.toHaveBeenCalled();
    expect(navigator.navigate).toHaveBeenCalledOnce();
  });
});
