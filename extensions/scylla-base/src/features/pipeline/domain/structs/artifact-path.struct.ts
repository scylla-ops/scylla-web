export type ArtifactPathIssue = 'absolute' | 'parent' | 'invalid';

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
