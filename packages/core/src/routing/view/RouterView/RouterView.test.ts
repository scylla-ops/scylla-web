import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/query-core';
import { msg } from '@lingui/core/macro';
import {
  currentPathname,
  currentSearch,
  navigateTo,
  routePathname,
  routeTrail,
  setAppNavigator,
  type PageLoader,
  type RoutePermission,
} from '@scylla/core-sdk';
import {
  CREATE_SECRET,
  LIST_SECRETS,
  READ_PROJECT,
  granted,
} from '../../__test__/test-permission.fixture.ts';
import type { AppRouterConfig } from '../../compilation/compile-routes.ts';
import { createAppRouter } from '../../runtime/app-router.ts';
import {
  breakLoadOnce,
  breakLoads,
  breakOnce,
  failsThisLoad,
  holdLoads,
  loadGate,
} from './fixtures/broken-page.fixture.ts';
import TestBrokenPage from './fixtures/TestBrokenPage.fixture.svelte';
import TestEnterPage from './fixtures/TestEnterPage.fixture.svelte';
import TestFallback from './fixtures/TestFallback.fixture.svelte';
import TestFrame from './fixtures/TestFrame.fixture.svelte';
import TestGuard from './fixtures/TestGuard.fixture.svelte';
import TestOtherPage from './fixtures/TestOtherPage.fixture.svelte';
import TestPage from './fixtures/TestPage.fixture.svelte';
import TestLayout from './fixtures/TestLayout.fixture.svelte';
import TestWrapper from './fixtures/TestWrapper.fixture.svelte';
import RouterView from './RouterView.svelte';

const page: PageLoader = () => Promise.resolve({ default: TestPage });
const otherPage: PageLoader = () => Promise.resolve({ default: TestOtherPage });
const brokenPage: PageLoader = () => Promise.resolve({ default: TestBrokenPage });
const enterPage: PageLoader = () => Promise.resolve({ default: TestEnterPage });
/** A chunk that is gone after a deploy: the import rejects. */
const stalePage: PageLoader = async () => {
  await loadGate();
  if (failsThisLoad()) throw new Error('stale chunk');
  return { default: TestOtherPage };
};
/** A page behind a permission: the test counts its imports. */
const lockedPage = vi.fn<PageLoader>(() => Promise.resolve({ default: TestPage }));

const config: AppRouterConfig = {
  mounts: {
    public: {},
    app: { layout: TestLayout, shell: true },
    workspace: { parent: 'app', path: ':slug', wrapper: TestWrapper },
    project: { parent: 'workspace', path: 'projects/:projectId' },
  },
  fallback: TestFallback,
  guard: TestGuard,
  shell: TestFrame,
  modules: [
    {
      id: 'test',
      routes: {
        public: [{ path: 'login', page: otherPage }],
        workspace: [
          { redirect: 'secrets' },
          {
            path: 'secrets',
            permission: LIST_SECRETS,
            breadcrumb: () => ({ label: msg`Secrets` }),
            page,
            children: [
              {
                path: 'new',
                permission: CREATE_SECRET,
                breadcrumb: () => ({ label: msg`New` }),
                page,
              },
              { path: ':secretId', page },
            ],
          },
          {
            path: 'vaults',
            redirect: '/:slug/secrets',
            children: [{ path: ':secretId', redirect: '/:slug/secrets/:secretId' }],
          },
          { path: 'open', breadcrumb: () => ({ label: msg`Open` }), page: otherPage },
          { path: 'tabs/:tab', inPageParams: ['tab'], page },
          // The same page with and without its in-page param, as the release notes.
          {
            path: 'notes',
            page,
            children: [{ path: ':note', inPageParams: ['note'], page }],
          },
          // Another page under the in-page param: a new mount.
          {
            path: 'files',
            page: otherPage,
            children: [{ path: ':file', inPageParams: ['file'], page }],
          },
          { path: 'broken', page: brokenPage },
          { path: 'enter', page: enterPage },
          { path: 'stale', page: stalePage },
          { path: 'locked', permission: LIST_SECRETS, page: lockedPage },
        ],
      },
    },
  ],
};

const grantOnly = (...permissions: RoutePermission[]) => {
  granted.clear();
  permissions.forEach(permission => granted.add(permission));
};

const renderAt = async (pathname: string) => {
  const navigator = createAppRouter(config);
  setAppNavigator(navigator);
  navigator.navigate(pathname, { replace: true });
  await expect.poll(() => routePathname()).toBe(pathname);
  return render(RouterView);
};

beforeEach(() => granted.clear());

afterEach(() => {
  setAppNavigator(null);
});

describe('the app router', () => {
  it('renders the page of the URL inside the layout, the shell and the wrappers, in that order', async () => {
    await renderAt('/acme/open');

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toContainElement(screen.getByTestId('frame'));
    expect(screen.getByTestId('frame')).toContainElement(screen.getByTestId('wrapper'));
    expect(screen.getByTestId('wrapper')).toHaveAttribute('data-slug', 'acme');
  });

  it('plays no enter transition of a part of the page at its first paint', async () => {
    await renderAt('/acme/enter');

    const part = await screen.findByTestId('enter-page');

    expect(vi.mocked(Element.prototype.animate).mock.contexts).not.toContain(part);
  });

  it('gives the route parameters to the page as props', async () => {
    grantOnly(LIST_SECRETS);
    await renderAt('/acme/secrets/secret-1');

    expect(await screen.findByTestId('page')).toHaveTextContent('slug=acme secretId=secret-1');
  });

  it('renders a public route without the layout or the shell', async () => {
    await renderAt('/login');

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
    expect(screen.queryByTestId('layout')).not.toBeInTheDocument();
    expect(screen.queryByTestId('frame')).not.toBeInTheDocument();
  });

  it('renders the fallback inside the layout and the shell for a URL inside a workspace', async () => {
    await renderAt('/acme/nothing/here');

    expect(await screen.findByTestId('fallback')).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toContainElement(screen.getByTestId('frame'));
    expect(screen.getByTestId('frame')).toContainElement(screen.getByTestId('fallback'));
  });

  it('follows a redirect relative to the route', async () => {
    grantOnly(LIST_SECRETS);
    await renderAt('/acme');

    expect(await screen.findByTestId('page')).toHaveTextContent('slug=acme');
    expect(currentPathname()).toBe('/acme/secrets');
  });

  it('sends an old URL to its new URL, with the same id and query', async () => {
    grantOnly(LIST_SECRETS);
    const navigator = createAppRouter(config);
    setAppNavigator(navigator);
    navigator.navigate('/acme/vaults/secret-1?tab=keys', { replace: true });
    await expect.poll(() => routePathname()).toBe('/acme/vaults/secret-1');
    render(RouterView);

    expect(await screen.findByTestId('page')).toHaveTextContent('slug=acme secretId=secret-1');
    expect(currentPathname()).toBe('/acme/secrets/secret-1');
    expect(currentSearch()).toBe('?tab=keys');
  });

  it('keeps the page mounted when only a param of `inPageParams` changes', async () => {
    await renderAt('/acme/tabs/one');
    const mounted = await screen.findByTestId('page');

    navigateTo('/acme/tabs/two');
    await expect.poll(() => routePathname()).toBe('/acme/tabs/two');

    // The same element: no new mount, no transition. The page reads the tab from the route.
    expect(screen.getByTestId('page')).toBe(mounted);
  });

  it('keeps the page mounted when its in-page param comes on the URL of the same page', async () => {
    await renderAt('/acme/notes');
    const mounted = await screen.findByTestId('page');

    navigateTo('/acme/notes/one', { replace: true });
    await expect.poll(() => routePathname()).toBe('/acme/notes/one');

    expect(screen.getByTestId('page')).toBe(mounted);
  });

  it('mounts the page of an in-page param when the route without it shows another page', async () => {
    await renderAt('/acme/files');
    await screen.findByTestId('other-page');

    navigateTo('/acme/files/one', { replace: true });

    expect(await screen.findByTestId('page')).toBeInTheDocument();
  });

  it('mounts the page again when another param changes', async () => {
    grantOnly(LIST_SECRETS);
    await renderAt('/acme/secrets/secret-1');
    const first = await screen.findByTestId('page');

    navigateTo('/acme/secrets/secret-2');

    const second = await screen.findByText(/secretId=secret-2/);
    expect(second).not.toBe(first);
  });

  it('shows the page of the new URL after a navigation', async () => {
    await renderAt('/acme/open');
    await screen.findByTestId('other-page');

    grantOnly(LIST_SECRETS);
    navigateTo('/acme/secrets/secret-2');

    expect(await screen.findByTestId('page')).toHaveTextContent('secretId=secret-2');
  });

  it('resolves a relative navigation from the current page', async () => {
    grantOnly(LIST_SECRETS);
    await renderAt('/acme/secrets/secret-1');
    await screen.findByTestId('page');

    navigateTo('..');

    await expect.poll(() => currentPathname()).toBe('/acme/secrets');
  });

  it('keeps the query string apart from the pathname', async () => {
    await renderAt('/acme/open');
    await screen.findByTestId('other-page');

    navigateTo('/acme/open?nodes=build,test', { replace: true });

    await expect.poll(() => window.location.search).toBe('?nodes=build,test');
    expect(currentPathname()).toBe('/acme/open');
  });
});

describe('a page that fails', () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows an error in its place when its render throws, and keeps the layout, the shell and the wrappers', async () => {
    breakOnce();
    await renderAt('/acme/broken');

    expect(await screen.findByText("We couldn't open this page")).toBeInTheDocument();
    expect(screen.getByTestId('layout')).toBeInTheDocument();
    expect(screen.getByTestId('frame')).toBeInTheDocument();
    expect(screen.getByTestId('wrapper')).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
  });

  it('renders the page again on "Try again"', async () => {
    breakOnce();
    await renderAt('/acme/broken');
    await screen.findByText("We couldn't open this page");

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('broken-page')).toHaveTextContent('recovered');
  });

  it('shows the same error when its chunk cannot be loaded, and keeps the frame', async () => {
    breakLoadOnce();
    await renderAt('/acme/stale');

    expect(await screen.findByText("We couldn't open this page")).toBeInTheDocument();
    expect(screen.getByTestId('frame')).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
  });

  it('imports the page again on "Try again" after a chunk that could not be loaded', async () => {
    breakLoadOnce();
    await renderAt('/acme/stale');
    await screen.findByText("We couldn't open this page");

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });

  it('says that the network is off, and opens the page by itself when it is back', async () => {
    onlineManager.setOnline(false);
    try {
      breakLoadOnce();
      await renderAt('/acme/stale');

      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText("You're offline")).toBeInTheDocument();
      expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });

  it('keeps the same error state with a busy button while the new import runs', async () => {
    breakLoadOnce();
    await renderAt('/acme/stale');
    const alert = await screen.findByRole('alert');
    const button = within(alert).getByRole('button', { name: 'Try again' });
    const open = holdLoads();

    await userEvent.click(button);

    expect(screen.getByRole('alert')).toBe(alert);
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByTestId('other-page')).not.toBeInTheDocument();

    open();
    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });

  it('keeps the same error state and the focus on its button when the new import fails too', async () => {
    breakLoads(2);
    await renderAt('/acme/stale');
    const alert = await screen.findByRole('alert');
    const button = within(alert).getByRole('button', { name: 'Try again' });
    consoleError.mockClear();

    await userEvent.click(button);

    await waitFor(() => expect(button).not.toHaveAttribute('aria-disabled'));
    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBe(button);
    expect(button).toHaveFocus();
    expect(consoleError).toHaveBeenCalledWith('[RouteEntry] page failed', expect.any(Error));

    await userEvent.click(button);
    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });
});

describe('the route guard', () => {
  it('renders the page when no route on the URL declares a permission', async () => {
    await renderAt('/acme/open');

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });

  it("puts a page that declares a permission inside the access policy's guard", async () => {
    grantOnly(READ_PROJECT);
    await renderAt('/acme/secrets');

    expect(await screen.findByTestId('denied')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).not.toBeInTheDocument();
  });

  it('checks a child that asks for more than its parent against its own permission', async () => {
    grantOnly(LIST_SECRETS);
    await renderAt('/acme/secrets/new');

    expect(await screen.findByTestId('denied')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).not.toBeInTheDocument();
  });

  it('does not import the page that the guard does not show', async () => {
    lockedPage.mockClear();
    grantOnly(READ_PROJECT);
    await renderAt('/acme/locked');

    expect(await screen.findByTestId('denied')).toBeInTheDocument();
    expect(lockedPage).not.toHaveBeenCalled();
  });

  it('imports the page once the guard shows it', async () => {
    lockedPage.mockClear();
    grantOnly(LIST_SECRETS);
    await renderAt('/acme/locked');

    expect(await screen.findByTestId('page')).toBeInTheDocument();
    expect(lockedPage).toHaveBeenCalledTimes(1);
  });

  it('guards a page with its own permission only, never with the one of its parent', async () => {
    grantOnly(READ_PROJECT);
    await renderAt('/acme/secrets/secret-1');

    expect(await screen.findByTestId('page')).toHaveTextContent('secretId=secret-1');
  });

  it('does not treat a route with only a breadcrumb as a permission', async () => {
    await renderAt('/acme/open');

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
    expect(screen.queryByTestId('denied')).not.toBeInTheDocument();
  });
});

describe('the route trail', () => {
  it('lists the crumbs on the URL with the pathname of their route', async () => {
    grantOnly(LIST_SECRETS, CREATE_SECRET);
    await renderAt('/acme/secrets/new');
    await screen.findByTestId('page');

    expect(routeTrail().map(crumb => crumb.pathname)).toEqual([
      '/acme/secrets',
      '/acme/secrets/new',
    ]);
  });
});

describe('the links of the app', () => {
  it('opens a link of the app without a page load', async () => {
    await renderAt('/acme/secrets/secret-1');
    const link = document.createElement('a');
    link.href = '/acme/open';
    link.textContent = 'open';
    document.body.append(link);

    await userEvent.click(link);

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
    expect(currentPathname()).toBe('/acme/open');
    link.remove();
  });

  it('leaves a link that opens a new tab to the browser', async () => {
    await renderAt('/acme/open');
    const link = document.createElement('a');
    link.href = '/acme/secrets';
    link.target = '_blank';
    document.body.append(link);
    let prevented: boolean | undefined;
    const record = (event: MouseEvent) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener('click', record);

    await userEvent.click(link);

    expect(prevented).toBe(false);
    expect(currentPathname()).toBe('/acme/open');
    window.removeEventListener('click', record);
    link.remove();
  });

  it('leaves a link that the server serves to the browser', async () => {
    await renderAt('/acme/open');
    const link = document.createElement('a');
    link.href = '/auth/github/start?return_to=x';
    link.rel = 'external';
    document.body.append(link);
    let prevented: boolean | undefined;
    const record = (event: MouseEvent) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener('click', record);

    await userEvent.click(link);

    expect(prevented).toBe(false);
    expect(currentPathname()).toBe('/acme/open');
    window.removeEventListener('click', record);
    link.remove();
  });

  it('follows the browser back to the previous page', async () => {
    await renderAt('/acme/open');
    navigateTo('/acme/secrets/secret-3');
    await screen.findByTestId('page');

    history.back();

    expect(await screen.findByTestId('other-page')).toBeInTheDocument();
  });
});
