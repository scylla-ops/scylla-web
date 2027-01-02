export type ArtifactPathIssue = 'absolute' | 'parent' | 'invalid' | 'repeated';

/** The most paths of files that a node keeps (`Node::MAX_ARTIFACTS` in scylla-domain). */
export const MAX_ARTIFACT_PATHS = 20;

/**
 * The server's rule for the path of a file, a folder or a pattern that a node keeps: it stays in
 * the folder of the job, and is not this folder. A pattern that does not compile is left to the
 * server.
 */
export const artifactPathIssue = (raw: string): ArtifactPathIssue | null => {
  const path = raw.trim().replace(/^\.\//, '');
  if (path.startsWith('/')) return 'absolute';

  const parts = path.split('/');
  if (parts.includes('..')) return 'parent';
  return /[\\:]/.test(path) || parts.every(part => !part || part === '.') ? 'invalid' : null;
};

/** A path as the server keeps it: `./dist/` is `dist`. */
const keptPath = (raw: string): string =>
  raw
    .trim()
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');

/** The issue of each path of a node, in order. A path that comes two times is refused the second time. */
export const artifactPathIssues = (paths: readonly string[]): (ArtifactPathIssue | null)[] => {
  const kept = paths.map(keptPath);
  return paths.map(
    (path, index) =>
      artifactPathIssue(path) ?? (kept.indexOf(kept[index]) < index ? 'repeated' : null),
  );
};
