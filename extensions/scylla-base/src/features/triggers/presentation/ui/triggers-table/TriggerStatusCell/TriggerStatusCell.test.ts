import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip, render, getByHint } from '@test/render.ts';
import { formatDateTime } from '@shared/utils/date-utils.ts';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import TriggerStatusCell from './TriggerStatusCell.svelte';

const trigger = (overrides: Partial<TriggerEntity> = {}): TriggerEntity => ({
  id: 'trigger-1',
  pipelineId: 'pipeline-1',
  name: 'nightly',
  source: { kind: 'cron', expression: '0 0 * * *' },
  inputs: [],
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  fromFile: false,
  ...overrides,
});

const webhook = { kind: 'webhook' as const, webhookUrl: 'https://x/y', conditions: [] };

describe('TriggerStatusCell', () => {
  it('shows "Never fired" when there is no lastResult and no lastFiredAt', () => {
    render(TriggerStatusCell, { trigger: trigger() });
    expect(screen.getByText('Never fired')).toBeInTheDocument();
  });

  it('puts the outcome and the date on two lines with no gap: the row keeps its height', () => {
    render(TriggerStatusCell, {
      trigger: trigger({ source: webhook, lastFiredAt: '2026-01-01T00:00:00.000Z' }),
    });

    const lines = screen.getByRole('time').parentElement;
    expect(lines).toHaveClass('flex-col');
    expect(lines?.className).not.toMatch(/\bgap-/);
  });

  it('shows "Error" for a failed last fire', () => {
    render(TriggerStatusCell, {
      trigger: trigger({
        lastFiredAt: '2026-01-01T00:00:00.000Z',
        lastResult: { kind: 'failed', error: 'timeout' },
      }),
    });
    expect(screen.getByText('Error')).toBeInTheDocument();
  });

  it('carries the failure reason as the badge title, so it is not lost', () => {
    render(TriggerStatusCell, {
      trigger: trigger({
        lastFiredAt: '2026-01-01T00:00:00.000Z',
        lastResult: { kind: 'failed', error: 'timeout' },
      }),
    });
    expect(getByHint('timeout')).toBeInTheDocument();
  });

  it('shows "Skipped", not an error, for a delivery that did not match, with the reason in a tooltip', async () => {
    render(TriggerStatusCell, {
      trigger: trigger({
        source: webhook,
        lastFiredAt: '2026-01-01T00:00:00.000Z',
        lastResult: { kind: 'skipped', reason: 'No match: /ref is refs/heads/dev' },
      }),
    });

    expect(screen.queryByText('Error')).not.toBeInTheDocument();
    await userEvent.hover(screen.getByText('Skipped'));
    expect(await findTooltip()).toHaveTextContent('No match: /ref is refs/heads/dev');
  });

  it('shows "OK" for a succeeded last fire', () => {
    render(TriggerStatusCell, {
      trigger: trigger({
        lastFiredAt: '2026-01-01T00:00:00.000Z',
        lastResult: { kind: 'succeeded' },
      }),
    });
    expect(screen.getByText('OK')).toBeInTheDocument();
  });

  it('shows "Unknown" for a fired trigger whose outcome arm this build does not recognize', () => {
    render(TriggerStatusCell, {
      trigger: trigger({
        lastFiredAt: '2026-01-01T00:00:00.000Z',
        lastResult: { kind: 'unknown' },
      }),
    });
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('has fired (not "Never fired") when only lastFiredAt is set, with no lastResult', () => {
    render(TriggerStatusCell, { trigger: trigger({ lastFiredAt: '2026-01-01T00:00:00.000Z' }) });

    expect(screen.queryByText('Never fired')).not.toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('a disabled webhook trigger explains the URL returns 404', () => {
    render(TriggerStatusCell, { trigger: trigger({ enabled: false, source: webhook }) });
    expect(screen.getByText('disabled')).toHaveAttribute('data-hint', 'disabled: URL returns 404');
  });

  it('a disabled cron trigger just says "disabled"', () => {
    render(TriggerStatusCell, { trigger: trigger({ enabled: false }) });
    expect(screen.getByText('disabled')).not.toHaveAttribute('data-hint');
  });

  it('an enabled cron trigger with no next fire time shows nothing extra', () => {
    render(TriggerStatusCell, { trigger: trigger({ nextFireAt: undefined }) });
    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });

  describe('the time of a fire', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('tells when an enabled cron trigger fires next, with the whole date in the title', () => {
      const nextFireAt = '2026-06-01T15:00:00.000Z';
      render(TriggerStatusCell, { trigger: trigger({ nextFireAt }) });

      const time = screen.getByRole('time');
      expect(time).toHaveTextContent(/^in 3 h$/);
      expect(time).toHaveAttribute('datetime', nextFireAt);
      expect(time).toHaveAttribute('data-hint', formatDateTime(nextFireAt));
    });

    it.each([
      ['in 30\u00a0s', '2026-06-01T12:00:30.000Z'],
      ['5\u00a0min ago', '2026-06-01T11:55:00.000Z'],
      ['2 days ago', '2026-05-30T12:00:00.000Z'],
    ])('says "now" for a next fire of a cron trigger %s, never a past time', (_, nextFireAt) => {
      render(TriggerStatusCell, {
        trigger: trigger({ nextFireAt, lastFiredAt: '2026-05-29T12:00:00.000Z' }),
      });

      const time = screen.getByRole('time');
      expect(time).toHaveTextContent(/^now$/);
      expect(time).toHaveAttribute('datetime', nextFireAt);
      expect(time).toHaveAttribute('data-hint', formatDateTime(nextFireAt));
    });

    it('tells when an enabled webhook trigger fired, with the whole date in the title', () => {
      const lastFiredAt = '2026-06-01T10:00:00.000Z';
      render(TriggerStatusCell, {
        trigger: trigger({ source: webhook, lastFiredAt, lastResult: { kind: 'succeeded' } }),
      });

      const time = screen.getByRole('time');
      expect(time).toHaveTextContent(/^2 h ago$/);
      expect(time).toHaveAttribute('datetime', lastFiredAt);
      expect(time).toHaveAttribute('data-hint', formatDateTime(lastFiredAt));
      expect(time).toHaveClass('max-w-full', 'truncate');
    });
  });
});
