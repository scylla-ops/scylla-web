import type { PipelineNodeEntity } from '../entities/pipeline-node.entity.ts';

/** The common cases that New pipeline offers as a ready pipeline. */
export const PIPELINE_STARTER_IDS = ['tests', 'docker-image', 'deploy'] as const;

export type PipelineStarterId = (typeof PIPELINE_STARTER_IDS)[number];

/**
 * A pipeline that works on a Linux runner once the user fills its values. The code comes from the
 * checkout of the linked repository. A secret is named but not created: the user adds it to the
 * secrets of the project.
 */
export interface PipelineStarter {
  /** The name of the new pipeline. */
  name: string;
  nodes: PipelineNodeEntity[];
  /** What starts it once it is created. None: a run by hand. */
  trigger?: 'push';
}

const IMAGE = { key: 'IMAGE', kind: 'literal', value: 'ghcr.io/my-org/my-app:latest' } as const;

export const PIPELINE_STARTERS: Readonly<Record<PipelineStarterId, PipelineStarter>> = {
  tests: {
    name: 'tests',
    trigger: 'push',
    nodes: [
      { id: 'install', deps: [], env: [], kind: 'script', shell: 'bash', script: 'npm ci' },
      {
        id: 'test',
        deps: [{ node: 'install' }],
        env: [],
        kind: 'script',
        shell: 'bash',
        script: 'npm test',
      },
    ],
  },
  'docker-image': {
    name: 'docker-image',
    nodes: [
      {
        id: 'build',
        deps: [],
        env: [IMAGE],
        kind: 'script',
        shell: 'sh',
        script: 'docker build -t "$IMAGE" .',
      },
      {
        id: 'push',
        deps: [{ node: 'build' }],
        env: [
          IMAGE,
          { key: 'REGISTRY', kind: 'literal', value: 'ghcr.io' },
          { key: 'REGISTRY_USER', kind: 'secret', secretRef: 'REGISTRY_USER' },
          { key: 'REGISTRY_TOKEN', kind: 'secret', secretRef: 'REGISTRY_TOKEN' },
        ],
        kind: 'script',
        shell: 'sh',
        script: [
          'echo "$REGISTRY_TOKEN" | docker login "$REGISTRY" -u "$REGISTRY_USER" --password-stdin',
          'docker push "$IMAGE"',
        ].join('\n'),
      },
    ],
  },
  deploy: {
    name: 'deploy',
    nodes: [
      {
        id: 'test',
        deps: [],
        env: [],
        kind: 'script',
        shell: 'bash',
        script: 'npm ci\nnpm test',
      },
      {
        id: 'deploy',
        deps: [{ node: 'test' }],
        env: [
          { key: 'DEPLOY_HOST', kind: 'literal', value: 'deploy@example.com' },
          {
            key: 'DEPLOY_COMMAND',
            kind: 'literal',
            value: 'cd /srv/my-app && git pull && docker compose up -d',
          },
          { key: 'SSH_PRIVATE_KEY', kind: 'secret', secretRef: 'SSH_PRIVATE_KEY' },
        ],
        kind: 'script',
        shell: 'sh',
        script: [
          'umask 077',
          "trap 'rm -f deploy_key' EXIT",
          'printf \'%s\\n\' "$SSH_PRIVATE_KEY" > deploy_key',
          'ssh -i deploy_key -o StrictHostKeyChecking=accept-new "$DEPLOY_HOST" "$DEPLOY_COMMAND"',
        ].join('\n'),
      },
    ],
  },
};

/** The starter that a text names (a parameter of the URL), else `null`: a blank pipeline. */
export const starterIdOf = (value: string): PipelineStarterId | null =>
  PIPELINE_STARTER_IDS.find(id => id === value) ?? null;
