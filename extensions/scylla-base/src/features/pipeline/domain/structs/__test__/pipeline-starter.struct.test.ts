// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  nodeIssues,
  pipelineIssue,
} from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import { runsStep } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
import {
  PIPELINE_STARTER_IDS,
  PIPELINE_STARTERS,
  starterIdOf,
} from '../pipeline-starter.struct.ts';

const starters = PIPELINE_STARTER_IDS.map(id => [id, PIPELINE_STARTERS[id]] as const);

describe('PIPELINE_STARTERS', () => {
  it.each(starters)(
    'makes a pipeline %s that the server accepts and that can run',
    (_, starter) => {
      expect(pipelineIssue(starter)).toBeNull();
      expect(nodeIssues(starter.nodes).size).toBe(0);
    },
  );

  it.each(starters)('runs each step of %s on the runner, with no container', (_, starter) => {
    const steps = starter.nodes.filter(runsStep);

    expect(steps).toHaveLength(starter.nodes.length);
    expect(steps.every(step => !step.image)).toBe(true);
  });

  it('names the secrets of the registry and of the server, and holds no value of them', () => {
    const secrets = starters.flatMap(([, starter]) =>
      starter.nodes
        .flatMap(node => ('env' in node ? node.env : []))
        .filter(env => env.kind === 'secret'),
    );

    expect(secrets.map(env => env.key)).toEqual([
      'REGISTRY_USER',
      'REGISTRY_TOKEN',
      'SSH_PRIVATE_KEY',
    ]);
    expect(secrets.every(env => env.kind === 'secret' && env.secretRef === env.key)).toBe(true);
  });

  it('runs the tests at each push, and the image and the deploy by hand', () => {
    expect(PIPELINE_STARTERS.tests.trigger).toBe('push');
    expect(PIPELINE_STARTERS['docker-image'].trigger).toBeUndefined();
    expect(PIPELINE_STARTERS.deploy.trigger).toBeUndefined();
  });

  it('builds and pushes the image with Docker', () => {
    const scripts = PIPELINE_STARTERS['docker-image'].nodes.map(node =>
      node.kind === 'script' ? node.script : '',
    );

    expect(scripts[0]).toContain('docker build');
    expect(scripts[1]).toContain('docker push');
  });
});

describe('starterIdOf', () => {
  it('reads the starter of a parameter of the URL', () => {
    expect(starterIdOf('docker-image')).toBe('docker-image');
  });

  it('reads no starter, thus a blank pipeline, from an empty or unknown text', () => {
    expect(starterIdOf('')).toBeNull();
    expect(starterIdOf('blank')).toBeNull();
    expect(starterIdOf('Tests')).toBeNull();
  });
});
