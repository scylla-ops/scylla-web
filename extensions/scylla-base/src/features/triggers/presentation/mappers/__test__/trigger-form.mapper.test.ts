// @vitest-environment node
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  buildTriggerDraft,
  conditionsAreValid,
  triggerToConditions,
  triggerToDraftInputs,
  triggerToGitRules,
} from '../trigger-form.mapper.ts';
import { convertCronToLocal } from '../cron-timezone.mapper.ts';
import { isCronExpressionValid } from '@base/features/triggers/domain/structs/cron-expression.struct.ts';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import type { WebhookCondition } from '@base/features/triggers/domain/structs/webhook-condition.struct.ts';

describe('triggerToDraftInputs', () => {
  it('flattens each input to its key/kind/value', () => {
    const trigger = {
      inputs: [
        { key: 'branch', value: { kind: 'literal', value: 'main' } },
        { key: 'sha', value: { kind: 'jsonPointer', value: '/head/sha' } },
      ],
    } as unknown as TriggerEntity;

    expect(triggerToDraftInputs(trigger)).toEqual([
      { key: 'branch', valueKind: 'literal', value: 'main' },
      { key: 'sha', valueKind: 'jsonPointer', value: '/head/sha' },
    ]);
  });

  it('returns an empty list for an undefined trigger', () => {
    expect(triggerToDraftInputs(undefined)).toEqual([]);
  });
});

describe('buildTriggerDraft', () => {
  it('trims the name and drops inputs with a blank key', () => {
    const draft = buildTriggerDraft({
      name: '  github-push  ',
      kind: 'webhook',
      cronExpression: '',
      inputs: [
        { key: '  branch  ', valueKind: 'literal', value: 'main' },
        { key: '   ', valueKind: 'literal', value: 'dropped' },
      ],
    });

    expect(draft.name).toBe('github-push');
    expect(draft.inputs).toEqual([{ key: 'branch', value: { kind: 'literal', value: 'main' } }]);
    expect(draft.source).toEqual({ kind: 'webhook', conditions: [] });
  });

  it('a jsonPointer input kind is only honored for a Webhook trigger', () => {
    const webhookDraft = buildTriggerDraft({
      name: 'x',
      kind: 'webhook',
      cronExpression: '',
      inputs: [{ key: 'sha', valueKind: 'jsonPointer', value: '/head/sha' }],
    });
    expect(webhookDraft.inputs).toEqual([
      { key: 'sha', value: { kind: 'jsonPointer', value: '/head/sha' } },
    ]);

    const cronDraft = buildTriggerDraft({
      name: 'x',
      kind: 'cron',
      cronExpression: '0 0 * * *',
      inputs: [{ key: 'sha', valueKind: 'jsonPointer', value: '/head/sha' }],
    });
    // A cron trigger has no payload: always literal.
    expect(cronDraft.inputs).toEqual([{ key: 'sha', value: { kind: 'literal', value: '/head/sha' } }]);
  });

  it('a Cron draft converts the expression (still a well-formed 5-field cron)', () => {
    const draft = buildTriggerDraft({
      name: 'nightly',
      kind: 'cron',
      cronExpression: ' 0 3 * * * ',
      inputs: [],
    });

    expect(draft.source.kind).toBe('cron');
    if (draft.source.kind === 'cron') {
      expect(isCronExpressionValid(draft.source.expression)).toBe(true);
    }
  });
});

describe('buildTriggerDraft of a schedule', () => {
  const hostZone = process.env.TZ;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-01-15T10:00:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
    if (hostZone === undefined) delete process.env.TZ;
    else process.env.TZ = hostZone;
  });

  const sentExpression = (cronExpression: string, storedCronExpression?: string) => {
    const { source } = buildTriggerDraft({
      name: 'nightly',
      kind: 'cron',
      cronExpression,
      storedCronExpression,
      inputs: [],
    });
    return source.kind === 'cron' ? source.expression : undefined;
  };

  describe.each(['Europe/Paris', 'Asia/Kolkata', 'America/Los_Angeles', 'UTC'])('in %s', zone => {
    beforeEach(() => {
      process.env.TZ = zone;
    });

    it.each(['0 8 * * *', '30 23 * * 1-5', '15 2 1 * *'])(
      'sends the stored %s back as it is when the form did not change it',
      stored => {
        expect(sentExpression(convertCronToLocal(stored), stored)).toBe(stored);
      },
    );

    it.each(['*/15 * * * *', '0 9,18 * * *', '30 * * * *', '0 9 * *'])(
      'sends %s as it was written: no hour to convert',
      expression => {
        expect(sentExpression(expression)).toBe(expression);
        expect(sentExpression(expression, expression)).toBe(expression);
        expect(sentExpression(expression, '0 8 * * *')).toBe(expression);
      },
    );
  });

  it.each([
    ['Europe/Paris', '0 10 * * *', '0 9 * * *'],
    ['Asia/Kolkata', '0 9 * * *', '30 3 * * *'],
    ['America/Los_Angeles', '0 20 * * 1', '0 4 * * 2'],
    ['UTC', '0 9 * * *', '0 9 * * *'],
  ])('in %s, converts the local %s one time, to %s', (zone, local, utc) => {
    process.env.TZ = zone;

    expect(sentExpression(local)).toBe(utc);
    expect(sentExpression(local, '0 12 * * *')).toBe(utc);
  });

  it('keeps a stored range of days that the local time moves across midnight', () => {
    process.env.TZ = 'Europe/Paris';
    const local = convertCronToLocal('30 23 * * 1-5');

    expect(local).toBe('30 0 * * 2,3,4,5,6');
    expect(sentExpression(local, '30 23 * * 1-5')).toBe('30 23 * * 1-5');
  });

  it('keeps a stored hour whose local time occurs two times on the day of the save', () => {
    process.env.TZ = 'Europe/Paris';
    vi.setSystemTime(new Date('2026-10-25T10:00:00Z'));
    const local = convertCronToLocal('0 1 * * *');

    expect(local).toBe('0 2 * * *');
    expect(sentExpression(local)).toBe('0 0 * * *');
    expect(sentExpression(local, '0 1 * * *')).toBe('0 1 * * *');
  });
});

describe('triggerToGitRules', () => {
  it('keeps the rules of the trigger for its kind, and gives the defaults to the others', () => {
    const trigger = {
      source: { kind: 'tag', patterns: ['v*'] },
    } as unknown as TriggerEntity;

    expect(triggerToGitRules(trigger)).toEqual({
      push: { kind: 'push', branches: [], excludeBranches: [], skipCi: true },
      pullRequest: {
        kind: 'pullRequest',
        branches: [],
        events: ['opened', 'newCommits', 'reopened', 'readyForReview'],
        drafts: false,
      },
      tag: { kind: 'tag', patterns: ['v*'] },
    });
  });
});

describe('buildTriggerDraft of a Git kind', () => {
  it('sends the rules of the chosen kind only, as copies', () => {
    const rules = triggerToGitRules();
    rules.push.branches.push('main');
    rules.tag.patterns.push('v*');

    const draft = buildTriggerDraft({
      name: ' push-main ',
      kind: 'push',
      cronExpression: '',
      inputs: [{ key: 'sha', valueKind: 'jsonPointer', value: '/after' }],
      rules,
    });

    expect(draft).toEqual({
      name: 'push-main',
      source: { kind: 'push', branches: ['main'], excludeBranches: [], skipCi: true },
      // A Git trigger has no payload: always literal.
      inputs: [{ key: 'sha', value: { kind: 'literal', value: '/after' } }],
    });
    expect(draft.source.kind === 'push' && draft.source.branches).not.toBe(rules.push.branches);
  });
});

describe('the conditions of a webhook', () => {
  it('sends trimmed copies, with one value for is and matches', () => {
    const draft = buildTriggerDraft({
      name: 'push-main',
      kind: 'webhook',
      cronExpression: '',
      inputs: [],
      conditions: [
        { source: 'header', field: ' X-GitHub-Event ', operator: 'is', values: [' push ', 'tag'] },
        { source: 'jsonPointer', field: '/ref', operator: 'oneOf', values: ['main', ' dev '] },
      ],
    });

    expect(draft.source).toEqual({
      kind: 'webhook',
      conditions: [
        { source: 'header', field: 'X-GitHub-Event', operator: 'is', values: ['push'] },
        { source: 'jsonPointer', field: '/ref', operator: 'oneOf', values: ['main', 'dev'] },
      ],
    });
  });

  it('gives the form copies of the conditions of a webhook trigger, and none for another kind', () => {
    const condition = {
      source: 'jsonPointer',
      field: '/ref',
      operator: 'is',
      values: ['refs/heads/main'],
    } as const;
    const webhook = {
      source: { kind: 'webhook', webhookUrl: 'https://x/webhooks/1', conditions: [condition] },
    } as unknown as TriggerEntity;
    const cron = { source: { kind: 'cron', expression: '0 3 * * *' } } as unknown as TriggerEntity;

    const copies = triggerToConditions(webhook);

    expect(copies).toEqual([condition]);
    expect(copies[0]?.values).not.toBe(condition.values);
    expect(triggerToConditions(cron)).toEqual([]);
  });

  it('refuses a pointer with no slash first, a blank header name and a blank value', () => {
    const valid: WebhookCondition = {
      source: 'jsonPointer',
      field: '/ref',
      operator: 'is',
      values: ['main'],
    };

    expect(conditionsAreValid([valid])).toBe(true);
    expect(conditionsAreValid([{ ...valid, field: 'ref' }])).toBe(false);
    expect(conditionsAreValid([{ ...valid, source: 'header', field: ' ' }])).toBe(false);
    expect(conditionsAreValid([{ ...valid, source: 'header', field: 'X Event' }])).toBe(false);
    expect(conditionsAreValid([{ ...valid, values: [] }])).toBe(false);
    expect(conditionsAreValid([{ ...valid, values: ['  '] }])).toBe(false);
  });
});
