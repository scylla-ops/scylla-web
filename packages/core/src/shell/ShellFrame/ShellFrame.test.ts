import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync, tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { msg } from '@lingui/core/macro';
import { ShieldCheckIcon } from '@lucide/svelte';
import type { AccessPolicy, ShellContributions, TrailCrumb } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import type { NavEntry } from '../../routing/compilation/nav-entries.ts';
import { setShellConfig } from '../shell-config.ts';
import Bar from '../__test__/Bar.fixture.svelte';
import Stub from '../__test__/Stub.fixture.svelte';
import ShellFrameFixture from './ShellFrame.fixture.svelte';

const toastSuccess = vi.fn();
vi.mock('svelte-sonner', () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args), error: vi.fn() },
}));

let navigator: ReturnType<typeof installTestNavigator>;
const matchMedia = window.matchMedia;

const onPhone = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

beforeEach(() => {
  navigator = installTestNavigator();
  setShellConfig({
    entries: [],
    sections: [{ id: 'main', title: msg`Main` }],
    contributions: [{ overlays: [Stub] }],
  });
});

afterEach(() => {
  window.matchMedia = matchMedia;
  setShellConfig(null);
  navigator.restore();
});

describe('ShellFrame', () => {
  it('renders the page in the inset, beside the sidebars', () => {
    const { container } = render(ShellFrameFixture);

    expect(
      screen.getByText('page content').closest('[data-slot="sidebar-inset"]'),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-slot="sidebar-container"]')).toBeInTheDocument();
  });

  it('has no main landmark of its own, so the page gives the one main of the document', () => {
    render(ShellFrameFixture);

    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  it('keeps the top bar out of the page area: its header is a banner landmark', () => {
    render(ShellFrameFixture);

    expect(screen.getByRole('banner')).not.toContainElement(screen.getByText('page content'));
  });

  it('names the navigation landmarks of the rail and of the second sidebar', () => {
    render(ShellFrameFixture);

    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
  });

  it('starts with a link that skips the sidebars and gives the focus to the page area', async () => {
    const user = userEvent.setup();
    render(ShellFrameFixture);

    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(screen.getByText('page content').parentElement).toHaveFocus();
    expect(window.location.hash).toBe('');
  });

  it('has one toggle on a large screen: the separator of the rail', () => {
    render(ShellFrameFixture);

    expect(screen.getByRole('button', { name: 'Toggle Sidebar' })).toHaveAttribute(
      'data-slot',
      'sidebar-rail-separator',
    );
  });

  it('keeps the sheet and its toggle on a phone, with no rail', () => {
    onPhone();
    const { container } = render(ShellFrameFixture);

    expect(screen.getByRole('button', { name: 'Toggle Sidebar' })).toBeInTheDocument();
    expect(container.querySelector('[data-slot="sidebar-container"]')).not.toBeInTheDocument();
  });

  it('draws the light line below the top bar only, with no band beside it on a large screen', () => {
    const { container } = render(ShellFrameFixture);

    const cell = container.querySelector('[data-slot="sidebar-brand"]');
    expect(cell?.closest('[data-slot="sidebar-rail-panel"]')).not.toBeNull();
    expect(cell).not.toHaveClass('border-b');
    expect(screen.getByRole('banner')).toHaveClass('md:h-17', 'border-b', 'border-border');
    expect(screen.getByRole('banner').className).not.toMatch(/border-input/);
  });

  it('keeps the border line below the top bar on a phone, which has no band', () => {
    onPhone();
    const { container } = render(ShellFrameFixture);

    expect(container.querySelector('[data-slot="sidebar-brand"]')).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveClass('border-b', 'border-border');
  });

  it('renders the overlays that the modules give', () => {
    render(ShellFrameFixture);

    expect(screen.getByText('stub')).toBeInTheDocument();
  });

  it('keeps the padding of the pages when no overlay covers the bottom of the view', () => {
    render(ShellFrameFixture);

    const area = screen.getByText('page content').parentElement;
    expect(area?.style.getPropertyValue('--shell-bottom-inset')).toBe('0px');
    expect(area).toHaveClass('pb-[max(0.5rem,var(--shell-bottom-inset))]');
  });

  it('keeps the room of the scroll bar, so a page that grows does not move to the left', () => {
    render(ShellFrameFixture);

    expect(screen.getByText('page content').parentElement).toHaveClass('[scrollbar-gutter:stable]');
  });

  it('keeps free below the pages the largest band that an overlay covers', () => {
    setShellConfig({
      entries: [],
      sections: [{ id: 'main', title: msg`Main` }],
      contributions: [{ overlays: [Stub], bottomInset: 56 }, { bottomInset: 20 }],
    });
    render(ShellFrameFixture);

    const area = screen.getByText('page content').parentElement;
    expect(area?.style.getPropertyValue('--shell-bottom-inset')).toBe('56px');
    expect(area).toHaveClass(
      'pb-[max(0.5rem,var(--shell-bottom-inset))]',
      'md:pb-[max(2rem,var(--shell-bottom-inset))]',
    );
  });

  describe('the share button', () => {
    const onPage = (share?: true | { url: () => string | null }) => {
      navigator.restore();
      navigator = installTestNavigator({ share });
      setShellConfig({
        entries: [],
        sections: [{ id: 'main', title: msg`Main` }],
        contributions: [
          { topBarEnd: [Bar], shareHint: () => 'Hint of the first module' },
          { shareHint: () => 'Only members of Acme with access can open it.' },
        ],
      });
      render(ShellFrameFixture);
    };

    it('sits between the crumbs and the parts at the end of the top bar, on a page that shares', () => {
      onPage(true);

      const button = within(screen.getByRole('banner')).getByRole('button', { name: 'Copy link' });
      // The cell of the crumbs takes the free width, thus the button stays at the right end.
      expect(button.previousElementSibling).toHaveClass('min-w-6', 'flex-1');
      expect(button.nextElementSibling).toHaveTextContent('bar');
    });

    it('is not on a page that does not share', () => {
      onPage();

      expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
    });

    it('hides while the page gives no link', () => {
      onPage({ url: () => null });

      expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
    });

    it('copies the link of the page, with the hint of the last module that gives one', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      Object.defineProperty(window.navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
      onPage({ url: () => 'https://scylla.test/acme/dashboards/dash-7' });

      await userEvent.click(screen.getByRole('button', { name: 'Copy link' }));

      expect(writeText).toHaveBeenCalledWith('https://scylla.test/acme/dashboards/dash-7');
      expect(toastSuccess).toHaveBeenCalledWith('Link copied', {
        description: 'Only members of Acme with access can open it.',
      });
    });
  });

  describe('the crumbs of the top bar', () => {
    const MACHINES = { id: 'machines', title: msg`Machines` };
    const inMachines = (title: string, url: string): NavEntry => ({
      section: 'main',
      title: { id: title, message: title },
      mount: 'workspace',
      url,
      pattern: [':workspaceSlug', url],
      group: MACHINES,
    });
    const crumb = (label: string, pathname: string): TrailCrumb => ({
      breadcrumb: () => ({ label }),
      pathname,
    });
    const runnerTrail = [crumb('Runners', '/acme/runners'), crumb('builder-1', '/acme/runners/1')];

    const onPage = (
      pathname: string,
      trail: TrailCrumb[],
      contributions: ShellContributions[] = [],
    ) => {
      navigator.restore();
      navigator = installTestNavigator({ pathname, trail });
      setShellConfig({
        entries: [inMachines('Runners', 'runners'), inMachines('Apps', 'apps')],
        sections: [{ id: 'main', title: msg`Main` }],
        contributions: [{ linkParams: () => ({ workspaceSlug: 'acme' }) }, ...contributions],
      });
      return render(ShellFrameFixture);
    };

    /** The label of each crumb, in order. */
    const labels = () =>
      [...document.querySelectorAll('[data-slot="breadcrumb-item"]')].map(item =>
        item.textContent?.trim(),
      );
    const trailNav = () => document.querySelector<HTMLElement>('[data-slot="breadcrumb"]');
    const currentRow = () =>
      document.querySelector('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"]) [aria-current="page"]');

    it('start at the rail item, then the selected row of the second sidebar, as links on a deeper page', () => {
      onPage('/acme/runners/1', runnerTrail);

      expect(labels()).toEqual(['Machines', 'Runners', 'builder-1']);
      const trail = within(trailNav() as HTMLElement);
      expect(trail.getByRole('link', { name: 'Machines' })).toHaveAttribute('href', '/acme/runners');
      expect(trail.getByRole('link', { name: 'Runners' })).toHaveAttribute('href', '/acme/runners');
      expect(screen.getByRole('heading', { name: 'Machines' })).toBeInTheDocument();
    });

    it('start at the row that the second sidebar marks', () => {
      onPage('/acme/apps', [crumb('Apps', '/acme/apps')]);
      expect(labels()).toEqual(['Machines', 'Apps']);
      expect(currentRow()).toHaveTextContent('Apps');
    });

    it('start at a link of a module that the second sidebar marks', () => {
      const links: ShellContributions = {
        secondSidebarLinks: shown => () =>
          shown() === 'machines' ? [{ title: 'builder-1', href: '/acme/runners/1' }] : [],
      };
      onPage('/acme/runners/1', runnerTrail, [links]);

      expect(currentRow()).toHaveTextContent('builder-1');
      expect(labels()).toEqual(['Machines', 'builder-1']);
    });

    it('show the name that a panel gives after the root, and the root alone while it is not known', () => {
      let name: string | undefined = 'Ops overview';
      const panel: ShellContributions = {
        secondSidebarPanels: { machines: Stub },
        secondSidebarPanelCrumbs: { machines: () => name },
      };
      const { unmount } = onPage('/acme/runners/1', runnerTrail, [panel]);
      expect(labels()).toEqual(['Machines', 'Ops overview']);
      unmount();

      name = undefined;
      onPage('/acme/runners/1', runnerTrail, [panel]);
      expect(labels()).toEqual(['Machines']);
      expect(within(trailNav() as HTMLElement).getByRole('link', { name: 'Machines' })).toBeInTheDocument();
    });

    it('are the same on a phone, with the crumb of a panel', () => {
      onPhone();
      onPage('/acme/runners/1', runnerTrail, [
        {
          secondSidebarPanels: { machines: Stub },
          secondSidebarPanelCrumbs: { machines: () => 'Ops overview' },
        },
      ]);

      expect(labels()).toEqual(['Machines', 'Ops overview']);
    });

    it('are not on a page with no rail item, and the bar keeps its height', () => {
      onPage('/acme/lost', [crumb('Lost', '/acme/lost')]);

      expect(document.querySelector('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"])')).toBeNull();
      expect(trailNav()).toBeNull();
      expect(screen.getByRole('banner')).toHaveClass('h-14', 'md:h-17');
    });

    it('stay the same after the rail opens', async () => {
      const { container } = onPage('/acme/runners/1', runnerTrail);
      const space = container.querySelector<HTMLElement>('[data-slot="sidebar-rail-space"]');

      await userEvent.click(space as HTMLElement);

      expect(container.querySelector('[data-slot="sidebar-rail-panel"]')).toHaveAttribute(
        'data-state',
        'expanded',
      );
      expect(labels()).toEqual(['Machines', 'Runners', 'builder-1']);
    });

    describe('folded around the name of a project', () => {
      const names = new SvelteMap<string, string>();
      const inProjects = (
        section: string,
        title: string,
        url: string,
        pattern: string[],
      ): NavEntry => ({
        section,
        title: { id: title, message: title },
        mount: 'workspace',
        url,
        pattern,
      });

      beforeEach(() => {
        names.set('project', 'customer-facing-pa');
        navigator.restore();
        navigator = installTestNavigator({
          pathname: '/acme/projects/p1/pipelines/d1/jobs/j1',
          params: { workspaceSlug: 'acme', projectId: 'p1' },
          trail: [
            crumb('Pipelines', '/acme/projects/p1'),
            crumb('deploy', '/acme/projects/p1/pipelines/d1'),
            crumb('Jobs', '/acme/projects/p1/pipelines/d1/jobs'),
            crumb('#j1', '/acme/projects/p1/pipelines/d1/jobs/j1'),
          ],
        });
        setShellConfig({
          entries: [
            inProjects('projects', 'All projects', 'projects', [':workspaceSlug', 'projects']),
            inProjects('project', 'Pipelines', '', [':workspaceSlug', 'projects', ':projectId']),
          ],
          sections: [
            { id: 'projects', title: msg`Projects`, railItem: { icon: ShieldCheckIcon } },
            {
              id: 'project',
              title: msg`Project`,
              within: { railItem: 'projects', titleParam: 'projectName' },
            },
          ],
          contributions: [
            {
              linkParams: () => ({ workspaceSlug: 'acme' }),
              breadcrumbParams: () => ({ projectName: names.get('project') ?? '' }),
            },
          ],
        });
        // The root 16 px, each other crumb 50 px, a separator and the fold button 16 px, the row
        // 90 px: the trail folds to `… › #j1`, and the project is in the middle of the hidden run.
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
          this: Element,
        ) {
          const crumbs = [
            ...(this.parentElement?.querySelectorAll('[data-measure="crumb"]') ?? []),
          ];
          const width = this.matches('[data-slot="breadcrumb-list"]')
            ? 90
            : this.matches('[data-measure="separator"], [data-measure="fold"]')
              ? 16
              : this.matches('[data-measure="crumb"]')
                ? crumbs.indexOf(this) === 0
                  ? 16
                  : 50
                : 0;
          return new DOMRect(0, 0, width, 0);
        });
      });

      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('show the name of the project of the URL in the second sidebar when it comes', () => {
        render(ShellFrameFixture);
        const ellipsis = () => document.querySelectorAll('[data-slot="breadcrumb-ellipsis"]');
        expect(ellipsis()).toHaveLength(1);
        expect(labels()).toEqual(['#j1']);

        names.set('project', 'storefront');
        flushSync();

        expect(ellipsis()).toHaveLength(1);
        expect(labels()).toEqual(['#j1']);
        const aside = document.querySelector<HTMLElement>('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"])');
        expect(
          within(aside as HTMLElement).getByRole('heading', { name: 'storefront' }),
        ).toBeInTheDocument();
      });
    });
  });

  describe('in a space', () => {
    const entry = (section: string, title: string, url: string, mount: string): NavEntry => ({
      section,
      title: { id: title, message: title },
      mount,
      url,
      pattern: mount === 'admin' ? ['admin', url] : [':workspaceSlug', url],
    });

    beforeEach(() => {
      setShellConfig({
        entries: [
          entry('admin', 'Users', 'users', 'admin'),
          entry('admin', 'Roles', 'roles', 'admin'),
          entry('main', 'Secrets', 'secrets', 'workspace'),
        ],
        sections: [
          { id: 'main', title: msg`Main` },
          {
            id: 'admin',
            title: msg`Administration`,
            space: { icon: ShieldCheckIcon, bar: Bar },
          },
        ],
        contributions: [{ sidebarFooter: [Stub], topBarEnd: [Bar], brand: Bar as never }],
      });
    });

    it('shows the title and the bar of the space above one column with its links', () => {
      const { container } = render(ShellFrameFixture, { space: 'admin' });

      const title = container.querySelector('[data-slot="space-title"]');
      expect(title).toHaveClass('md:w-64', 'items-center', 'border-b', 'md:border-r');
      expect(within(title as HTMLElement).getByRole('heading')).toHaveTextContent('Administration');
      expect(container.querySelector('[data-slot="space-bar"]')).toHaveTextContent('bar');
      const column = container.querySelector('[data-slot="space-nav"]') as HTMLElement;
      expect(column).toHaveClass('w-64', 'border-r', 'bg-second-sidebar');
      expect(
        within(column)
          .getAllByRole('button')
          .map(link => link.textContent?.trim()),
      ).toEqual(['Users', 'Roles']);
      expect(within(column).getByText('stub')).toBeInTheDocument();
    });

    it('has no rail, no brand and no end of the top bar', () => {
      const { container } = render(ShellFrameFixture, { space: 'admin' });

      expect(container.querySelector('[data-slot="sidebar-rail-panel"]')).not.toBeInTheDocument();
      expect(container.querySelector('[data-slot="sidebar-brand"]')).not.toBeInTheDocument();
      expect(screen.getAllByText('bar')).toHaveLength(1);
    });

    it('renders the page in the inset, beside the column', () => {
      render(ShellFrameFixture, { space: 'admin' });

      expect(
        screen.getByText('page content').closest('[data-slot="sidebar-inset"]'),
      ).toBeInTheDocument();
    });

    it('has the skip link of the frame too', () => {
      render(ShellFrameFixture, { space: 'admin' });

      expect(screen.getByRole('link', { name: 'Skip to content' })).toBeInTheDocument();
    });

    it('plays no fade in its column when the access becomes ready', async () => {
      const state = new SvelteMap([['ready', false]]);
      const access: AccessPolicy = {
        can: () => true,
        ready: () => state.get('ready') ?? false,
        guard: Stub as AccessPolicy['guard'],
      };
      setShellConfig({
        entries: [entry('admin', 'Users', 'users', 'admin')],
        sections: [
          { id: 'main', title: msg`Main` },
          { id: 'admin', title: msg`Administration`, space: { icon: ShieldCheckIcon, bar: Bar } },
        ],
        access,
        contributions: [],
      });
      const { container } = render(ShellFrameFixture, { space: 'admin' });
      const column = container.querySelector('[data-slot="space-nav"]') as HTMLElement;
      expect(column.querySelector('[data-slot="skeleton"]')).not.toBeNull();

      state.set('ready', true);
      await tick();

      expect(within(column).getByRole('button', { name: 'Users' })).toBeInTheDocument();
      const wrapper = column.querySelector('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"]) > div');
      expect(vi.mocked(Element.prototype.animate).mock.contexts).not.toContain(wrapper);
    });

    it('keeps the frame of the app for a space that no section declares', () => {
      const { container } = render(ShellFrameFixture, { space: 'main' });

      expect(container.querySelector('[data-slot="space-frame"]')).not.toBeInTheDocument();
      expect(container.querySelector('[data-slot="sidebar-container"]')).toBeInTheDocument();
    });
  });
});
