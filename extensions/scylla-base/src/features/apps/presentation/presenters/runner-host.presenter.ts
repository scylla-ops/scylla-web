import {
  type AppEntity,
  type AppHost,
  OFFICIAL_RUNNER_PROGRAM,
} from '@base/features/apps/domain/entities/app.entity.ts';

export const programText = (host: Pick<AppHost, 'program' | 'programVersion' | 'version'>) => {
  const name = host.program || OFFICIAL_RUNNER_PROGRAM;
  const version = host.program ? host.programVersion : host.version;
  return version ? `${name} ${version}` : name;
};

export const suggestedLabelsOf = (
  runner: Pick<AppEntity, 'host' | 'labels' | 'automaticLabels'>,
): string[] =>
  (runner.host?.suggestedLabels ?? []).filter(
    label => !runner.labels.includes(label) && !runner.automaticLabels.includes(label),
  );
