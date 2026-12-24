import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip, render } from '@test/render.ts';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import TriggerSourceCell from './TriggerSourceCell.svelte';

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

describe('TriggerSourceCell', () => {
  it("shows a cron trigger's expression, converted to local time", () => {
    render(TriggerSourceCell, {
      trigger: trigger({ source: { kind: 'cron', expression: '0 0 * * *' } }),
    });

    // The text depends on the host's offset: only check a 5-field expression.
    expect(screen.getByText(/^\S+ \S+ \S+ \S+ \S+$/)).toBeInTheDocument();
    expect(screen.queryByText('–')).not.toBeInTheDocument();
  });

  it('falls back to an em dash for a blank cron expression', () => {
    render(TriggerSourceCell, {
      trigger: trigger({ source: { kind: 'cron', expression: '' } }),
    });
    expect(screen.getByText('–')).toBeInTheDocument();
  });

  it("shows a webhook trigger's full URL", () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/webhooks/1',
          conditions: [],
        },
      }),
    });

    // No fixed truncation: CSS cuts it, the full string is in the DOM.
    expect(screen.getByText('https://x/webhooks/1')).toBeInTheDocument();
  });

  it('offers a named control to copy a webhook URL', () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/webhooks/1',
          conditions: [],
        },
      }),
    });

    expect(screen.getByRole('button', { name: 'Copy url' })).toBeInTheDocument();
  });

  it('counts the conditions of a webhook in a badge, and lists them in its tooltip', async () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/webhooks/1',
          conditions: [
            { source: 'header', field: 'X-GitHub-Event', operator: 'is', values: ['push'] },
            { source: 'jsonPointer', field: '/ref', operator: 'matches', values: ['refs/heads/*'] },
          ],
        },
      }),
    });

    // The badge shows the count only: its whole text is for a screen reader.
    expect(screen.getByText('2')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('2 conditions')).toHaveClass('sr-only');

    await userEvent.hover(screen.getByText('2'));
    const tooltip = await findTooltip();
    expect(tooltip).toHaveTextContent('X-GitHub-Event is push');
    expect(tooltip).toHaveTextContent('/ref matches refs/heads/*');
  });

  it('keeps the address, its copy button and the badge on one line: the row keeps its height', () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/webhooks/1',
          conditions: [{ source: 'header', field: 'X-Event', operator: 'is', values: ['push'] }],
        },
      }),
    });

    const badge = screen.getByText('1 condition').parentElement;
    const line = badge?.parentElement;
    expect(line).toHaveClass('flex', 'items-center', 'gap-2');
    expect(line).not.toHaveClass('flex-col');
    expect(line).toContainElement(screen.getByText('https://x/webhooks/1'));
    expect(line).toContainElement(screen.getByRole('button', { name: 'Copy url' }));
    // A long address is cut; the badge keeps its width.
    expect(badge).toHaveClass('shrink-0');
    expect(badge?.previousElementSibling).toHaveClass('min-w-0');
  });

  it('shows no badge for a webhook with no condition', () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        source: { kind: 'webhook', webhookUrl: 'https://x/webhooks/1', conditions: [] },
      }),
    });

    expect(screen.queryByText(/condition/)).not.toBeInTheDocument();
  });

  it('puts the rules and the pipeline file on two lines with no gap: the row keeps its height', () => {
    render(TriggerSourceCell, {
      trigger: trigger({ source: { kind: 'tag', patterns: ['v*'] }, fromFile: true }),
      filePath: '.scylla/build.yaml',
    });

    const lines = screen.getByText(/build\.yaml/).parentElement;
    expect(lines).toHaveClass('flex-col');
    expect(lines?.className).not.toMatch(/\bgap-/);
  });

  it('shows a plain em dash for a source arm this build does not understand', () => {
    render(TriggerSourceCell, { trigger: trigger({ source: { kind: 'unknown' } }) });

    expect(screen.getByText('–')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('ends a long line of a Git trigger with an ellipsis, and gives it whole in its title', () => {
    render(TriggerSourceCell, {
      trigger: trigger({
        fromFile: true,
        source: { kind: 'push', branches: ['main'], excludeBranches: [], skipCi: false },
      }),
      filePath: '.scylla/pipelines/deploy-the-storefront.yaml',
    });

    const origin = screen.getByText('Defined in .scylla/pipelines/deploy-the-storefront.yaml');
    expect(origin).toHaveClass('max-w-full', 'truncate');
    expect(origin).toHaveAttribute('data-hint', origin.textContent?.trim());
    const rules = document.querySelector('code');
    expect(rules).toHaveAttribute('data-hint', rules?.textContent?.trim());
  });
});
