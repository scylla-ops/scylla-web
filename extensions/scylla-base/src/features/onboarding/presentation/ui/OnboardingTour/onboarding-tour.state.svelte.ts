import { SvelteMap } from 'svelte/reactivity';
import { createMutation, createQuery, getQueryClient } from '@scylla/core-sdk';
import { appQueries, CREATE_APP_MUTATION_KEY } from '@base/features/apps';
import { contextStore, currentPathname, navigateTo, scyllaNavigate } from '@platform/context';
import { toRune } from '@scylla/ui/stores';
import {
  advanceTour,
  closeTours,
  currentStepId,
  declineTour,
  doneTours,
  previousStepId,
  rememberSubject,
  reopenIntro,
  rewindTour,
  savedStepId,
  startTour,
  type OnboardingStatus,
  type OnboardingSubject,
} from '@base/features/onboarding/domain/structs/onboarding-status.struct.ts';
import {
  ONBOARDING_QUERY_KEY,
  onboardingMutations,
  onboardingQueries,
} from '@base/features/onboarding/presentation/onboarding.queries.ts';
import {
  isRunnerOffline,
  isOnPage,
  stepCount,
  tourView,
} from '@base/features/onboarding/presentation/presenters/tour.presenter.ts';
import {
  findTour,
  tourOfStep,
  type TourDefinition,
  type TourSpotStep,
} from './tour-steps.registry.ts';

const sameMutationKey = (
  key: readonly unknown[] | undefined,
  expected: readonly unknown[],
): boolean => !!key && JSON.stringify(key) === JSON.stringify(expected);

const createdRunnerId = (data: unknown): string | undefined => {
  if (typeof data !== 'object' || data === null || !('app' in data)) return undefined;
  const { app } = data;
  return typeof app === 'object' && app !== null && 'id' in app && typeof app.id === 'string'
    ? app.id
    : undefined;
};

const stepIdsOf = (tour: TourDefinition | undefined) => tour?.steps.map(step => step.id) ?? [];

const fallbackOf = (step: TourSpotStep, subject: OnboardingSubject) =>
  typeof step.fallback === 'function' ? step.fallback(subject) : step.fallback;

export const currentUserId = () => localStorage.getItem('userId') || 'anonymous';

/** Starts a tour from anywhere in the app (the help page): the overlay reads the same status. */
export const createTourLauncher = () => {
  const userId = currentUserId();
  const statusQuery = createQuery(() => onboardingQueries.status(userId));
  const save = createMutation(() => onboardingMutations.save(userId));

  return {
    get done() {
      return statusQuery.data ? doneTours(statusQuery.data) : [];
    },
    get activeTour() {
      const status = statusQuery.data;
      if (status?.kind !== 'in-progress') return undefined;
      return (findTour(status.tour) ?? tourOfStep(savedStepId(status)))?.id;
    },
    /** From `entry`, the tour starts on the page that offered it, at its step there. */
    start(tourId: string, entry?: { step: string; subject: OnboardingSubject }) {
      const tour = findTour(tourId);
      const first = entry ? tour?.steps.find(step => step.id === entry.step) : tour?.steps[0];
      if (!tour || !first) return;
      const status = statusQuery.data ?? { kind: 'not-started' as const };
      save.mutate(startTour(status, tour.id, first.id, entry?.subject));
      const subject = status.kind === 'not-started' ? {} : (status.subject ?? {});
      if (!entry && first.page) scyllaNavigate.goToWorkspaceRoute(first.page(subject));
    },
    decline(tourId: string) {
      const next = statusQuery.data ? declineTour(statusQuery.data, tourId) : null;
      if (next) save.mutate(next);
    },
    reopenIntro() {
      save.mutate(reopenIntro(statusQuery.data ?? { kind: 'not-started' }));
    },
  };
};

export const createOnboardingTour = (canStart: () => boolean) => {
  const userId = currentUserId();

  const statusQuery = createQuery(() => onboardingQueries.status(userId));
  const save = createMutation(() => onboardingMutations.save(userId));
  const launcher = createTourLauncher();

  let confirmingSkip = $state(false);
  let unlockedStepId = $state<string | null>(null);
  let rewoundStepId = $state<string | null>(null);

  const status = $derived(statusQuery.data);
  const tour = $derived.by((): TourDefinition | undefined => {
    if (status?.kind === 'in-progress') {
      return findTour(status.tour) ?? tourOfStep(savedStepId(status));
    }
    if (status?.kind === 'finished') return findTour(status.tour);
    return undefined;
  });
  const stepIds = $derived(stepIdsOf(tour));
  const step = $derived.by((): TourSpotStep | null => {
    if (!status || !tour) return null;
    const id = currentStepId(status, stepIds);
    return tour.steps.find(candidate => candidate.id === id) ?? null;
  });
  const view = $derived(status ? tourView(status, !!step, canStart()) : 'none');
  const subject = $derived<OnboardingSubject>(
    status && status.kind !== 'not-started' ? (status.subject ?? {}) : {},
  );
  const context = toRune(contextStore);
  const needsRunner = $derived(view === 'spot' && !!step?.needsRunner);
  const runnersQuery = createQuery(() => {
    const options = appQueries.runners(context().workspace.id ?? '');
    return { ...options, enabled: options.enabled !== false && needsRunner };
  });
  const runnerOffline = $derived(needsRunner && isRunnerOffline(runnersQuery.data, subject.agentId));

  const canGoNext = $derived(!!step && (!step.nextWhen || unlockedStepId === step.id));

  const left = new SvelteMap<string, string>();

  const write = (next: OnboardingStatus | null) => {
    if (next) save.mutate(next);
  };

  const advanceFrom = (stepId: string, found?: OnboardingSubject) => {
    if (!status) return;
    const next = advanceTour(status, stepIds, stepId, found);
    if (next) left.set(stepId, currentPathname());
    write(next);
  };

  const followMutations = () =>
    getQueryClient()
      .getMutationCache()
      .subscribe(event => {
        if (event.type !== 'updated' || event.action.type !== 'success') return;
        const { mutation } = event;
        if (sameMutationKey(mutation.options.mutationKey, CREATE_APP_MUTATION_KEY)) {
          const runnerId = createdRunnerId(mutation.state.data);
          if (status && runnerId) write(rememberSubject(status, { agentId: runnerId }));
          return;
        }
        const current = step;
        if (current?.advance.on !== 'mutation') return;

        if (!sameMutationKey(mutation.options.mutationKey, current.advance.key)) return;
        const found = current.advance.onSuccess?.(mutation.state.data, mutation.state.variables);
        advanceFrom(current.id, found);
      });

  $effect(followMutations);

  // Another tab fires it, and the repository after a merge with the server. The read is cheap, so
  // any key of the storage may trigger it.
  $effect(() => {
    const reload = () =>
      void getQueryClient().invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY(userId) });
    window.addEventListener('storage', reload);
    return () => window.removeEventListener('storage', reload);
  });

  const onStepPage = () => !step?.page || isOnPage(currentPathname(), step.page(subject));

  return {
    get view() {
      return view;
    },
    get tour() {
      return tour;
    },
    get step() {
      return step;
    },
    get subject() {
      return subject;
    },
    get done() {
      return status ? doneTours(status) : [];
    },
    get status() {
      return status;
    },
    get confirmingSkip() {
      return confirmingSkip;
    },
    get count() {
      return step ? stepCount(stepIds, step.id) : null;
    },
    get isLastStep() {
      return !!step && stepIds[stepIds.length - 1] === step.id;
    },
    get canGoNext() {
      return canGoNext;
    },
    get canGoPrevious() {
      return !!step && !step.noPrevious && previousStepId(stepIds, step.id) !== null;
    },
    get runnerOffline() {
      return runnerOffline;
    },
    get rewound() {
      return !!step && rewoundStepId === step.id;
    },
    get canGoBack() {
      return !!step?.page;
    },
    get onStepPage() {
      return onStepPage();
    },
    get isLoading() {
      return getQueryClient().isFetching() > 0;
    },

    startTour(tourId: string) {
      launcher.start(tourId);
    },
    startOffer(tourId: string, step: string, found: OnboardingSubject) {
      launcher.start(tourId, { step, subject: found });
    },
    declineOffer(tourId: string) {
      launcher.decline(tourId);
    },
    next() {
      if (step && canGoNext) advanceFrom(step.id);
    },
    previous() {
      if (!status || !step || !tour) return;
      if (step.noPrevious) return;
      const previous_ = tour.steps.find(
        candidate => candidate.id === previousStepId(stepIds, step.id),
      );
      const opensAgain = previous_?.holdsDialog ? fallbackOf(previous_, subject) : undefined;
      const to = opensAgain ?? previous_?.id;
      const target = tour.steps.find(candidate => candidate.id === to);
      if (!to || !target) return;
      write(rewindTour(status, stepIds, step.id, to));
      rewoundStepId = to;
      const before = left.get(to);
      const page = target.back ?? target.page;
      if (page) scyllaNavigate.goToWorkspaceRoute(page(subject));
      else if (before) navigateTo(before);
    },
    /** Opens the page that the click in the menu would open, and moves on. */
    go() {
      if (!step?.go) return;
      const page = step.go(subject);
      advanceFrom(step.id);
      scyllaNavigate.goToWorkspaceRoute(page);
    },
    advance(stepId: string, found?: OnboardingSubject) {
      advanceFrom(stepId, found);
    },
    unlock(stepId: string) {
      unlockedStepId = stepId;
    },
    lock(stepId: string) {
      if (unlockedStepId === stepId) unlockedStepId = null;
    },
    /** On another page the target is not lost: the user only has to come back. */
    recover(stepId: string) {
      const current = tour?.steps.find(candidate => candidate.id === stepId);
      const fallback = current && fallbackOf(current, subject);
      if (!status || !fallback || !onStepPage()) return;
      write(rewindTour(status, stepIds, stepId, fallback));
    },
    /** The user opened a result from the bar: the tour goes on at the step after the bar. */
    pick(stepId: string) {
      const current = tour?.steps.find(candidate => candidate.id === stepId);
      if (status && current?.picked) write(rewindTour(status, stepIds, stepId, current.picked));
    },
    goBack() {
      if (!step?.page) return;
      scyllaNavigate.goToWorkspaceRoute(step.page(subject));
    },
    openRunner() {
      scyllaNavigate.goToWorkspaceRoute(subject.agentId ? `/runners/${subject.agentId}` : '/runners');
    },
    requestSkip() {
      confirmingSkip = true;
    },
    cancelSkip() {
      confirmingSkip = false;
    },
    confirmSkip() {
      confirmingSkip = false;
      if (status) write(closeTours(status, 'skipped'));
    },
    skipIntro() {
      if (status) write(closeTours(status, 'skipped'));
    },
    finish() {
      if (status?.kind === 'finished') write(closeTours(status, 'completed'));
    },
  };
};

export type OnboardingTour = ReturnType<typeof createOnboardingTour>;
