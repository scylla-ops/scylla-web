import { afterEach, describe, expect, it, vi } from 'vitest';
import { installTestNavigator } from '@test/navigator.ts';
import { guardLeave } from '../leave-guard.ts';
import { openFormAt } from '../open-form.ts';

const PAGE = '/acme/dashboard';

let restore = () => {};
let stopGuard = () => {};

const at = (search = '') => {
  const navigator = installTestNavigator({ pathname: PAGE, search });
  restore = navigator.restore;
  return navigator.navigate;
};

afterEach(() => {
  stopGuard();
  restore();
});

describe('openFormAt', () => {
  it('navigates to another page as a link does', () => {
    const navigate = at();

    openFormAt('/acme/apps?add');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/acme/apps?add', undefined);
  });

  it('adds no entry to the history on the open page, and keeps its query', () => {
    const navigate = at('?range=7d');

    openFormAt(`${PAGE}?newDashboard`);

    expect(navigate).toHaveBeenCalledExactlyOnceWith(`${PAGE}?range=7d&newDashboard=`, {
      replace: true,
    });
  });

  it('asks a page with a draft before it opens a form on it', () => {
    const navigate = at();
    let leave = () => {};
    stopGuard = guardLeave(next => {
      leave = next;
      return true;
    });

    openFormAt(`${PAGE}?newDashboard`);
    expect(navigate).not.toHaveBeenCalled();

    leave();
    expect(navigate).toHaveBeenCalledOnce();
  });

  it('replaces a query with a value: another starter is another form', () => {
    const navigate = at('?starter=tests');

    openFormAt(`${PAGE}?starter=deploy`);
    expect(navigate).toHaveBeenLastCalledWith(`${PAGE}?starter=deploy`, { replace: true });

    openFormAt(PAGE);
    expect(navigate).toHaveBeenLastCalledWith(PAGE, { replace: true });
  });

  it('does nothing when the form is on the screen: its draft stays, with no question', () => {
    const navigate = at('?starter=tests');
    const guard = vi.fn(() => true);
    stopGuard = guardLeave(guard);

    openFormAt(`${PAGE}?starter=tests`);

    expect(guard).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
