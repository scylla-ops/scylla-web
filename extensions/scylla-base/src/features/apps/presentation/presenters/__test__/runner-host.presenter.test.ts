// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AppHost } from '@base/features/apps/domain/entities/app.entity.ts';
import { programText, suggestedLabelsOf } from '../runner-host.presenter.ts';

const host = (patch: Partial<AppHost>): AppHost => ({
  version: '0.7.7',
  os: 'linux',
  arch: 'x64',
  hostname: 'box',
  cpuCount: null,
  totalMemoryMb: null,
  capacity: 1,
  containerRuntime: '',
  protocol: 2,
  build: '',
  features: [],
  program: '',
  programVersion: '',
  suggestedLabels: [],
  ...patch,
});

describe('the program of a runner', () => {
  it('shows the program and its version', () => {
    expect(programText(host({ program: 'acme-runner', programVersion: '1.2.0' }))).toBe(
      'acme-runner 1.2.0',
    );
  });

  it('shows scylla-runner and the runner version for a runner with no program', () => {
    expect(programText(host({}))).toBe('scylla-runner 0.7.7');
  });

  it('shows only the name of a program with no version', () => {
    expect(programText(host({ program: 'acme-runner' }))).toBe('acme-runner');
  });
});

describe('the suggested labels of a runner', () => {
  it('keeps only the labels that the runner does not already have', () => {
    expect(
      suggestedLabelsOf({
        host: host({ suggestedLabels: ['gpu', 'deploy', 'linux', 'container'] }),
        labels: ['deploy'],
        automaticLabels: ['linux', 'x64', 'container'],
      }),
    ).toEqual(['gpu']);
  });

  it('gives no suggestion before the first hello', () => {
    expect(suggestedLabelsOf({ host: null, labels: [], automaticLabels: [] })).toEqual([]);
  });
});
