import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { expectNoLayoutShift } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { OnboardingStatus } from '@base/features/onboarding/domain/structs/onboarding-status.struct.ts';
import { dialogHoldStore } from '@scylla/ui/stores';
import OnboardingTour from './OnboardingTour.svelte';

let teardown: Array<() => void> = [];

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const setUp = (
  stored: OnboardingStatus = { kind: 'not-started' },
  pathname = '/acme/dashboard',
) => {
  const saveStatus = vi.fn((_userId: string, _status: OnboardingStatus) =>
    Promise.resolve(undefined),
  );
  const cache = withQueryClient();
  const navigator = installTestNavigator({ pathname });
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({
      onboarding: {
        onboardingRepository: {
          getStatus: () => Promise.resolve(stored),
          saveStatus,
        },
      },
    }),
  ];
  render(OnboardingTour);
  return { saveStatus };
};

beforeEach(() => {
  localStorage.clear();
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme', slug: null } });
  grant(Permission.CREATE_RUNNER, Permission.CREATE_PROJECT);
});

const pageElement = (html: string, selector: string) => {
  const page = document.createElement('main');
  page.innerHTML = html;
  document.body.appendChild(page);
  const target = page.querySelector<HTMLElement>(selector);
  if (!target) throw new Error(`no ${selector}`);
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(260, 10, 700, 600));
  Object.defineProperty(target, 'offsetWidth', { configurable: true, value: 700 });
  Object.defineProperty(target, 'offsetHeight', { configurable: true, value: 600 });
  teardown.push(() => page.remove());
  return page;
};

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('OnboardingTour', () => {
  it('welcomes a new user with the use cases, the key features, then a tour', async () => {
    setUp();

    expect(await screen.findByText('Automate what you do by hand')).toBeInTheDocument();
    expect(screen.getByText('Tests at each push')).toBeInTheDocument();
    expect(screen.getByText('Docker image')).toBeInTheDocument();
    expect(screen.getByText('Deploy')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Your machines run the jobs')).toBeInTheDocument();
    for (let slide = 0; slide < 3; slide += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    }
    expect(await screen.findByText('Follow every job')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Choose a tour' }));

    expect(await screen.findByText('Start with a guided tour')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('Connect a runner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start this tour' })).toBeInTheDocument();
  });

  it('keeps the welcome dialog open on Escape, and Next in its place from slide to slide', async () => {
    const { saveStatus } = setUp();
    const next = await screen.findByRole('button', { name: 'Next' });
    const dialog = screen.getByRole('dialog');

    expect(dialog).toHaveAttribute('data-size', 'xl');
    expect(dialog).toHaveAttribute('data-tour', 'onboarding-intro');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBe(dialog);

    // Previous comes at the left edge on the second slide: it does not push Next.
    await expectNoLayoutShift(() => userEvent.click(next), next, {
      within: next.parentElement!,
      align: 'end',
    });
    expect(await screen.findByText('Your machines run the jobs')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
  });

  it('keeps the actions of the welcome dialog in its sticky footer, in view when the body scrolls', async () => {
    setUp();
    const next = await screen.findByRole('button', { name: 'Next' });
    const footer = () => screen.getByRole('dialog').querySelector('[data-slot=dialog-footer]');

    expect(footer()).toContainElement(next);
    for (let slide = 0; slide < 4; slide += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Choose a tour' }));

    expect(await screen.findByText('Start with a guided tour')).toBeInTheDocument();
    expect(footer()).toContainElement(screen.getByRole('button', { name: 'Explore on my own' }));
    expect(footer()).toContainElement(screen.getByRole('button', { name: 'Previous' }));
  });

  it('puts the docs link of the chooser in the body on a phone: the footer row keeps its height', async () => {
    setUp();
    await screen.findByRole('button', { name: 'Next' });
    for (let slide = 0; slide < 4; slide += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Choose a tour' }));
    await screen.findByText('Start with a guided tour');
    const dialog = screen.getByRole('dialog');
    const footer = dialog.querySelector<HTMLElement>('[data-slot=dialog-footer]')!;

    // One link for each width: below 640 px the body shows it, from 640 px up the footer row.
    const body = dialog.querySelector<HTMLElement>('[data-part=intro-docs-body]');
    const inRow = footer.querySelector<HTMLElement>('[data-part=intro-docs-footer]');
    expect(body).toHaveAccessibleName('Read the docs ›');
    expect(footer).not.toContainElement(body);
    expect(inRow).toHaveAccessibleName('Read the docs ›');
    expect(within(footer).getAllByRole('button').map(button => button.textContent?.trim())).toEqual(
      ['Previous', 'Explore on my own'],
    );
  });

  it('starts the recommended tour from the welcome dialog', async () => {
    const { saveStatus } = setUp();
    for (let slide = 0; slide < 4; slide += 1) {
      await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Choose a tour' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start this tour' }));

    await waitFor(() =>
      expect(saveStatus).toHaveBeenCalledWith('anonymous', {
        kind: 'in-progress',
        tour: 'agent',
        step: 'open-agents',
      }),
    );
  });

  it('gives the focus to the card of a step, so that Tab and a screen reader start there', async () => {
    // jsdom has no layout: the card has a height only here, and it is hidden without one.
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120);
    teardown.push(() => height.mockRestore());
    setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page' });
    pageElement('<div data-tour="runner-details"></div>', '[data-tour="runner-details"]');

    expect(await screen.findByText('Your runner')).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-tour-focus'));

    // The step does not change: the page takes its control away later.
    const control = document.body.appendChild(document.createElement('button'));
    control.focus();
    control.remove();
    expect(document.body).toHaveFocus();
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-tour-focus'));
  });

  it('stays away from a user who cannot create a runner', async () => {
    grant(Permission.CREATE_PROJECT);
    const { saveStatus } = setUp();

    await new Promise(resolve => setTimeout(resolve, 20));

    expect(screen.queryByText('Automate what you do by hand')).not.toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
  });

  it('asks before it closes the welcome dialog for good on Skip', async () => {
    const { saveStatus } = setUp();
    await userEvent.click(await screen.findByRole('button', { name: 'Skip' }));

    expect(await screen.findByText('Skip the tour?')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Skip the tour' }));

    await waitFor(() => expect(saveStatus).toHaveBeenCalledWith('anonymous', { kind: 'skipped' }));
  });

  it('keeps one 80% backdrop when Skip is confirmed over the welcome dialog', async () => {
    setUp();
    await userEvent.click(await screen.findByRole('button', { name: 'Skip' }));
    await screen.findByText('Skip the tour?');

    const overlays = [...document.querySelectorAll('[data-slot="dialog-overlay"]')];
    const dimming = overlays.filter(o => !o.className.includes('bg-transparent!'));
    expect(dimming).toHaveLength(1);
    expect(dimming[0]?.className).toContain('bg-overlay/80');
  });

  it('goes back to the welcome dialog from the confirmation of Skip', async () => {
    const { saveStatus } = setUp();
    await userEvent.click(await screen.findByRole('button', { name: 'Skip' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue the tour' }));

    await waitFor(() => expect(screen.queryByText('Skip the tour?')).not.toBeInTheDocument());
    expect(screen.getByText('Automate what you do by hand')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
  });

  it('confirms before skipping a tour, and can go back to it', async () => {
    const { saveStatus } = setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page' });
    pageElement('<div data-tour="runner-details"></div>', '[data-tour="runner-details"]');
    await userEvent.click(await screen.findByText('Skip'));

    expect(await screen.findByText('Skip the tour?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue the tour' }));

    expect(await screen.findByText('Your runner')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
  });

  it('asks before it leaves a tour when Escape or an outside click hits the bar, and Leave skips it', async () => {
    const { saveStatus } = setUp({ kind: 'in-progress', tour: 'search', step: 'search-find' });
    pageElement('<div data-slot="dialog-content"></div>', '[data-slot="dialog-content"]');
    await screen.findByText('Type a name');
    await waitFor(() => expect(dialogHoldStore.getState().held).toBe(true));

    dialogHoldStore.getState().onBlocked?.();

    expect(await screen.findByText('Skip the tour?')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Skip the tour' }));
    await waitFor(() => expect(saveStatus).toHaveBeenCalledWith('anonymous', { kind: 'skipped' }));
  });

  it('asks before it leaves a tour when Escape is pressed on the step before the bar opens', async () => {
    const { saveStatus } = setUp({ kind: 'in-progress', tour: 'search', step: 'open-search' });
    pageElement('<button data-tour="command-bar-trigger"></button>', '[data-tour="command-bar-trigger"]');
    await screen.findByText('Open the search bar');

    await userEvent.keyboard('{Escape}');

    expect(await screen.findByText('Skip the tour?')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalledWith('anonymous', { kind: 'skipped' });
    await userEvent.click(screen.getByRole('button', { name: 'Continue the tour' }));
    await waitFor(() => expect(screen.queryByText('Skip the tour?')).not.toBeInTheDocument());
    expect(saveStatus).not.toHaveBeenCalledWith('anonymous', { kind: 'skipped' });
  });

  it('keeps the bar and the step when the user continues', async () => {
    const { saveStatus } = setUp({ kind: 'in-progress', tour: 'search', step: 'search-prefix' });
    pageElement('<div data-slot="dialog-content"></div>', '[data-slot="dialog-content"]');
    await screen.findByText('Narrow the search');
    await waitFor(() => expect(dialogHoldStore.getState().onBlocked).toBeDefined());

    dialogHoldStore.getState().onBlocked?.();
    await userEvent.click(await screen.findByRole('button', { name: 'Continue the tour' }));

    expect(await screen.findByText('Narrow the search')).toBeInTheDocument();
    expect(saveStatus).not.toHaveBeenCalled();
  });

  it('shows the last card of the search tour on the page that a result opened', async () => {
    const { saveStatus } = setUp({ kind: 'in-progress', tour: 'search', step: 'search-keys' });
    pageElement('<button data-tour="command-bar-trigger"></button>', '[data-tour="command-bar-trigger"]');

    expect(await screen.findByText('Search from any page')).toBeInTheDocument();
    await userEvent.click(await screen.findByText('Finish'));
    await waitFor(() =>
      expect(saveStatus).toHaveBeenCalledWith('anonymous', {
        kind: 'finished',
        tour: 'search',
        done: ['search'],
      }),
    );
  });

  it('ends a tour on its own screen, which offers the next tour and completes', async () => {
    const { saveStatus } = setUp({ kind: 'finished', tour: 'agent', done: ['agent'] });

    expect(await screen.findByText('Your runner is ready 🎉')).toBeInTheDocument();
    const docs = screen.getByRole('link', { name: 'Read the docs ›' });
    expect(docs).toHaveAttribute('href', 'https://scylla-ops.com/docs');
    expect(docs).toHaveAttribute('target', '_blank');
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Start ›' })).toHaveLength(2);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish' }));

    await waitFor(() =>
      expect(saveStatus).toHaveBeenCalledWith('anonymous', { kind: 'completed', done: ['agent'] }),
    );
  });

  it('shows the step number beside the title, Skip at the top and Previous at the bottom', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page' });
    pageElement('<div data-tour="runner-details"></div>', '[data-tour="runner-details"]');

    const title = await screen.findByText('Your runner');
    const card = title.closest('[data-tour-focus]') as HTMLElement;
    const header = title.parentElement as HTMLElement;

    expect(within(header).getByText('5/5')).toBeInTheDocument();
    expect(within(header).getByText('Skip')).toBeInTheDocument();
    expect(within(card).getByText('Previous')).toBeInTheDocument();
    expect(within(card).getByText('Finish')).toBeInTheDocument();
  });

  it('repeats the button of the page with its state, and clicks it', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'new-agent' });
    const page = pageElement(
      '<div data-tour="runners"><span data-part="feature-header-new"><button disabled>Add a runner</button></span></div>',
      '[data-part="feature-header-new"]',
    );
    const real = page.querySelector('button') as HTMLButtonElement;
    const clicked = vi.fn();
    real.addEventListener('click', clicked);

    await screen.findByText('Add a runner', { selector: 'h2' });
    const card = document.querySelector('[data-tour-focus]') as HTMLElement;
    const copy = await within(card).findByText('Add a runner', { selector: 'button' });
    expect(copy).toBeDisabled();

    real.disabled = false;
    await waitFor(() => expect(copy).toBeEnabled());
    await userEvent.click(copy);

    expect(clicked).toHaveBeenCalledOnce();
  });

  it('blocks the whole page, target included, on a step with Next', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page' });
    const page = pageElement(
      '<div data-tour="runner-details"><button>open</button></div>',
      '[data-tour="runner-details"]',
    );

    expect(await screen.findByText('Your runner')).toBeInTheDocument();
    await waitFor(() => expect(page).toHaveAttribute('inert'));
    expect(document.querySelector('[data-tour-blocker]')).not.toBeNull();
  });

  it('leaves the target usable on a step that the user finishes with a click', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'open-agents' });
    const page = pageElement(
      '<button data-nav-url="runners">Runners</button>',
      '[data-nav-url="runners"]',
    );

    expect(await screen.findByText('Open Runners')).toBeInTheDocument();
    expect(page).not.toHaveAttribute('inert');
    expect(document.querySelector('[data-tour-blocker]')).toBeNull();
  });

  it('offers only Go back and Skip when the step is on another page, Previous greyed out', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page', subject: { agentId: 'a-1' } });

    const goBack = await screen.findByText('Go back to it', {}, { timeout: 4000 });
    const card = goBack.closest('[data-onboarding-tour]');

    expect(goBack.closest('button')).not.toBeNull();
    expect(screen.getByText('This step is on another page.')).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText('Skip')).toBeInTheDocument();
    expect(within(card as HTMLElement).queryByText('Finish')).not.toBeInTheDocument();
    expect(
      within(card as HTMLElement).getByText('Previous', { selector: 'button' }),
    ).toBeDisabled();
  });

  it('says what is absent on the page of the step, with Previous and no way to another page', async () => {
    setUp(
      { kind: 'in-progress', tour: 'secrets', step: 'use-secret', subject: { projectId: 'p-1' } },
      '/acme/projects/p-1/secrets',
    );

    const notice = await screen.findByText(
      'This page does not show what this step needs. Create it first, or skip the tour.',
      {},
      { timeout: 4000 },
    );
    const card = notice.closest('[data-onboarding-tour]') as HTMLElement;

    expect(within(card).queryByText('Go back to it')).not.toBeInTheDocument();
    expect(within(card).getByText('Previous', { selector: 'button' })).toBeEnabled();
  });

  it('says that the page is another one, with Previous too, for a step with a way back', async () => {
    setUp(
      { kind: 'in-progress', tour: 'secrets', step: 'use-secret', subject: { projectId: 'p-1' } },
      '/acme/dashboard',
    );

    const goBack = await screen.findByText('Go back to it', {}, { timeout: 4000 });
    const card = goBack.closest('[data-onboarding-tour]') as HTMLElement;

    expect(within(card).getByText('Previous', { selector: 'button' })).toBeEnabled();
  });

  it('keeps Go on a lost step of the menu', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'open-agents' });

    const go = await screen.findByText('Go', { selector: 'button' }, { timeout: 4000 });

    expect(go).toBeEnabled();
  });

  it('says that the person may not run the pipeline, and repeats no button', async () => {
    setUp(
      { kind: 'in-progress', tour: 'run', step: 'run-pipeline', subject: { projectId: 'p-1' } },
      '/acme/projects/p-1',
    );
    pageElement('<div data-tour="pipeline-actions"></div>', '[data-tour="pipeline-actions"]');

    expect(
      await screen.findByText("You don't have permission to run this pipeline."),
    ).toBeInTheDocument();
    const card = document.querySelector('[data-tour-focus]') as HTMLElement;
    expect(within(card).queryByText('Run', { selector: 'button' })).not.toBeInTheDocument();
  });

  it.each([
    ['no menu', ''],
    [
      'a menu with no Triggers',
      '<button data-part="row-actions-menu">Actions for nightly</button>',
    ],
  ])('says that the person may not manage the triggers, for a row with %s', async (_, menu) => {
    setUp(
      { kind: 'in-progress', tour: 'triggers', step: 'open-triggers', subject: { projectId: 'p-1' } },
      '/acme/projects/p-1',
    );
    pageElement(
      `<div data-tour="pipeline-actions">${menu}</div>`,
      menu ? '[data-part="row-actions-menu"]' : '[data-tour="pipeline-actions"]',
    );

    expect(
      await screen.findByText("You don't have permission to manage triggers."),
    ).toBeInTheDocument();
    const card = document.querySelector('[data-tour-focus]') as HTMLElement;
    expect(within(card).queryByText('Open the menu', { selector: 'button' })).toBeNull();
    expect(within(card).getByText('Skip')).toBeInTheDocument();
  });

  it.each([
    [
      'run',
      'run-pipeline',
      Permission.RUN_PIPELINE,
      "You don't have permission to run this pipeline.",
    ],
    [
      'triggers',
      'open-triggers',
      Permission.MANAGE_TRIGGERS,
      "You don't have permission to manage triggers.",
    ],
  ])('does not blame a permission that the person has, in a project with no pipeline (%s)', async (tour, step, permission, denied) => {
    grant(permission);
    setUp(
      { kind: 'in-progress', tour, step, subject: { projectId: 'p-1' } },
      '/acme/projects/p-1',
    );

    await screen.findByText(
      'This page does not show what this step needs. Create it first, or skip the tour.',
      {},
      { timeout: 4000 },
    );
    expect(screen.queryByText(denied)).toBeNull();
  });

  it.each([
    ['run', 'run-pipeline', "You don't have permission to run this pipeline."],
    ['triggers', 'open-triggers', "You don't have permission to manage triggers."],
  ])('gives the missing permission only, in a project with no pipeline (%s)', async (tour, step, denied) => {
    grant();
    setUp(
      { kind: 'in-progress', tour, step, subject: { projectId: 'p-1' } },
      '/acme/projects/p-1',
    );

    expect(await screen.findByText(denied, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(/This page does not show what this step needs/)).toBeNull();
  });

  it('opens the menu of the pipeline from the card, for the step of its triggers', async () => {
    grant(Permission.MANAGE_TRIGGERS);
    setUp(
      { kind: 'in-progress', tour: 'triggers', step: 'open-triggers', subject: { projectId: 'p-1' } },
      '/acme/projects/p-1',
    );
    const row = pageElement(
      '<div data-tour="pipeline-actions"><button data-part="row-actions-menu">Actions for nightly</button></div>',
      '[data-part="row-actions-menu"]',
    );
    const onMenu = vi.fn();
    row.querySelector('button')?.addEventListener('click', onMenu);

    await userEvent.click(await screen.findByText('Open the menu', { selector: 'button' }));

    expect(onMenu).toHaveBeenCalledOnce();
  });

  it('marks the document while a step shows, for what shares the corner with the card', async () => {
    setUp({ kind: 'in-progress', tour: 'agent', step: 'agent-page' });
    pageElement('<div data-tour="runner-details"></div>', '[data-tour="runner-details"]');

    await screen.findByText('Your runner');

    expect(document.documentElement).toHaveAttribute('data-tour-active');
  });

  it('offers the tour of a page on a first visit, and starts it there', async () => {
    const { saveStatus } = setUp({ kind: 'skipped', done: ['run'] }, '/acme/runners');

    const offer = await screen.findByRole('dialog', { name: 'Connect a runner' });
    expect(within(offer).getByText('First time here?')).toBeInTheDocument();
    await userEvent.click(within(offer).getByRole('button', { name: 'Start' }));

    await waitFor(() =>
      expect(saveStatus).toHaveBeenCalledWith('anonymous', {
        kind: 'in-progress',
        tour: 'agent',
        step: 'new-agent',
        done: ['run'],
      }),
    );
  });

  it('does not offer a tour again once the user turns it down', async () => {
    const { saveStatus } = setUp({ kind: 'completed' }, '/acme/access/roles');
    grant(Permission.MANAGE_WORKSPACE_ROLES);

    const offer = await screen.findByRole('dialog', { name: 'Make a role' });
    await userEvent.click(within(offer).getByRole('button', { name: 'Not now' }));

    await waitFor(() =>
      expect(saveStatus).toHaveBeenCalledWith('anonymous', {
        kind: 'completed',
        declined: ['roles'],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Make a role' })).not.toBeInTheDocument(),
    );
  });

  it('lets the welcome dialog go first on the page of a tour', async () => {
    setUp({ kind: 'not-started' }, '/acme/runners');

    expect(await screen.findByText('Automate what you do by hand')).toBeInTheDocument();
    expect(screen.queryByText('First time here?')).not.toBeInTheDocument();
  });

  it('greys Previous out on the first step, and offers Go on a step in the menu', async () => {
    setUp({ kind: 'in-progress', tour: 'roles', step: 'open-roles' });
    pageElement('<a data-nav-url="members">Members</a>', '[data-nav-url="members"]');

    const title = await screen.findByText('Open Roles');
    const card = title.closest('[data-tour-focus]') as HTMLElement;

    expect(within(card).getByText('Previous', { selector: 'button' })).toBeDisabled();
    expect(within(card).getByText('Go', { selector: 'button' })).toBeEnabled();
  });
});

describe('a job that waits for the runner of the tour', () => {
  const waitForJob = (...permissions: Permission[]) => {
    grant(Permission.LIST_APPS_BY_WORKSPACE, ...permissions);
    pageElement(
      '<div data-tour="pipeline-history" data-pipeline-id="pl-1"></div>',
      '[data-tour="pipeline-history"]',
    );
    setUp(
      {
        kind: 'in-progress',
        tour: 'run',
        step: 'wait-job',
        subject: { agentId: 'runner-7', projectId: 'p-1', pipelineId: 'pl-1' },
      },
      '/acme/projects/p-1',
    );
    teardown.push(
      withRegistry({
        apps: {
          appsRepository: {
            listApps: () => Promise.resolve([{ id: 'runner-7', connected: false }]),
          },
        },
      }),
    );
  };

  it('leads the person who can start the runner to its page', async () => {
    waitForJob(Permission.CREATE_APP);

    expect(await screen.findByText(/Your runner is offline/)).toBeInTheDocument();
    // By its text: with no layout, the card stays hidden, thus its button has no name.
    expect(screen.getByText('Open your runner')).toBeInTheDocument();
  });

  it('names the admins of the workspace to another person, with no action', async () => {
    waitForJob();

    expect(
      await screen.findByText(
        'This job waits for a runner. Ask an admin of Acme to start one.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Open your runner')).not.toBeInTheDocument();
  });
});
