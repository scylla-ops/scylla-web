import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type * as Onboarding from '@base/features/onboarding';
import { ANNOUNCED_VERSION } from '@base/features/onboarding';
import LaunchOverlays from './LaunchOverlays.svelte';
import Tour from './Tour.fixture.svelte';

const loadOnboardingTour = vi.hoisted(() => vi.fn());
vi.mock('@base/features/onboarding', async importOriginal => ({
  ...(await importOriginal<typeof Onboarding>()),
  loadOnboardingTour,
}));

const whatsNew = `What's new in Scylla ${ANNOUNCED_VERSION}`;

const getStatus = vi.fn();
let teardown: Array<() => void> = [];

beforeEach(() => {
  localStorage.clear();
  loadOnboardingTour.mockResolvedValue({ default: Tour });
  getStatus.mockResolvedValue({ kind: 'completed' });
  teardown = [
    withQueryClient().restore,
    withRegistry({ onboarding: { onboardingRepository: { getStatus } } }),
  ];
});
afterEach(() => teardown.forEach(restore => restore()));

describe('LaunchOverlays', () => {
  it('holds the onboarding tour back while the release announcement shows', async () => {
    render(LaunchOverlays);

    expect(await screen.findByText(whatsNew)).toBeInTheDocument();
    expect(loadOnboardingTour).not.toHaveBeenCalled();
    expect(screen.queryByText('tour')).not.toBeInTheDocument();
  });

  it('shows the tour once the announcement is dismissed', async () => {
    render(LaunchOverlays);
    await userEvent.click(await screen.findByRole('button', { name: 'Got it' }));

    expect(await screen.findByText('tour')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(whatsNew)).not.toBeInTheDocument());
  });

  it('starts with the tour on a new account, and marks the announcement as seen', async () => {
    getStatus.mockResolvedValue({ kind: 'not-started' });
    render(LaunchOverlays);

    expect(await screen.findByText('tour')).toBeInTheDocument();
    expect(screen.queryByText(whatsNew)).not.toBeInTheDocument();
    expect(localStorage.getItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`)).toBe('1');
  });

  it('shows the announcement to a person who comes back and never did the welcome', async () => {
    localStorage.setItem('whats-new-seen:0.1.0:release', '1');
    getStatus.mockResolvedValue({ kind: 'not-started' });
    render(LaunchOverlays);

    expect(await screen.findByText(whatsNew)).toBeInTheDocument();
  });

  it('shows the tour at once when the release was already seen', async () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`, '1');
    render(LaunchOverlays);

    expect(await screen.findByText('tour')).toBeInTheDocument();
  });
});
