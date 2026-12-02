import { msg, plural } from '@lingui/core/macro';

export const releaseNotesMessages = {
  releaseNotes: msg`Release notes`,
  subtitle: msg`Everything that changes in Scylla, version by version. Try each new feature in one click.`,
  keywords: msg`release notes changelog news version updates what's new`,

  kindFilter: msg`Type of change`,
  all: msg({ context: 'release-notes', message: 'All' }),
  added: msg({ context: 'release-notes-filter', message: 'New features' }),
  changed: msg({ context: 'release-notes-filter', message: 'Improvements' }),
  fixed: msg({ context: 'release-notes-filter', message: 'Fixes' }),
  addedBadge: msg({ context: 'release-notes', message: 'New' }),
  changedBadge: msg({ context: 'release-notes', message: 'Improved' }),
  fixedBadge: msg({ context: 'release-notes', message: 'Fixed' }),

  search: msg`Search the release notes`,
  searchPlaceholder: msg`Search the notes…`,
  clearSearch: msg({ context: 'release-notes', message: 'Clear the search' }),
  results: (total: number, query: string, versions: number, highlights: number, changes: number) =>
    msg`${plural(total, { one: '# result', other: '# results' })} for “${query}” in ${plural(versions, { one: '# version', other: '# versions' })}: ${plural(highlights, { one: '# highlight', other: '# highlights' })} and ${plural(changes, { one: '# change', other: '# changes' })}.`,
  noResult: (query: string) => msg`No result for “${query}”`,
  noResultHint: msg`Try another word, or browse all the versions.`,
  noResultInKind: (kind: string, query: string) => msg`No result in “${kind}” for “${query}”`,
  allKindsResults: (count: number) =>
    msg`With all the types: ${plural(count, { one: '# result', other: '# results' })}.`,
  showAllKinds: msg`Show all the types`,
  noMoreResult: (query: string) => msg`The other versions do not mention “${query}”.`,

  versions: msg`Versions`,
  versionCount: (line: string, count: number) =>
    msg`Line ${line} · ${plural(count, { one: '# version', other: '# versions' })}`,
  versionResults: (count: number) => msg`${plural(count, { one: '# result', other: '# results' })}`,
  jumpTo: msg`Go to a version`,
  jumpToValue: (label: string) => msg`Go to: ${label}`,
  latest: msg({ context: 'release-notes', message: 'Latest' }),
  latestVersion: msg`Latest version`,
  majorVersion: msg`Major version`,
  copyVersionLink: (version: string) => msg`Copy the link of ${version}`,
  shareVersionLink: (version: string) => msg`Share the link of ${version}`,
  versionCommand: (version: string) => msg`Release notes ${version}`,

  details: msg`The details`,
  changeCount: (count: number) => msg`${plural(count, { one: '# change', other: '# changes' })}`,
  matchCount: (count: number, total: number) =>
    msg`${plural(count, { one: `# change of ${total}`, other: `# changes of ${total}` })}`,
  readAll: (version: string) => msg`You have read everything since ${version}.`,
  backToTop: msg`Back to top`,
};
