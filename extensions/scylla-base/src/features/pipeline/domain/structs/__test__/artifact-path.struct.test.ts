// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { artifactPathIssue, artifactPathIssues } from '../artifact-path.struct.ts';

describe('artifactPathIssue', () => {
  it.each(['target/release/app', ' ./dist/ ', 'reports/**', '*.{xml,json}', 'a..b/c'])(
    'accepts %j',
    path => {
      expect(artifactPathIssue(path)).toBeNull();
    },
  );

  it.each([
    ['/tmp/app', 'absolute'],
    [' .//tmp/app', 'absolute'],
    ['../app', 'parent'],
    ['a/../../b', 'parent'],
    ['', 'invalid'],
    ['.', 'invalid'],
    ['./', 'invalid'],
    ['a\\b', 'invalid'],
    ['C:/app', 'invalid'],
  ])('refuses %j, as the server does: %s', (path, issue) => {
    expect(artifactPathIssue(path)).toBe(issue);
  });
});

describe('artifactPathIssues', () => {
  it('refuses the second of two paths that the server keeps as one', () => {
    expect(artifactPathIssues(['dist', ' ./dist/ ', 'dist/app', '/tmp', 'dist'])).toEqual([
      null,
      'repeated',
      null,
      'absolute',
      'repeated',
    ]);
  });
});
