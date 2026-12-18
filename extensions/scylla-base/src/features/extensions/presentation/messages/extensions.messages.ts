import { msg, plural } from '@lingui/core/macro';

export const extensionsMessages = {
  platform: msg`Platform`,
  extension: msg`Extension`,
  extensions: msg`Extensions`,
  loadError: msg`The installed extensions could not be read.`,
  noExtensions: msg`No extension installed`,
  noExtensionsHint: msg`Extensions come with the build of this server.`,
  active: msg({ context: 'feminine', message: 'Active' }),
  dependsOn: msg`Depends on`,
  noDependency: msg`No dependency`,
  moduleCount: (count: number) => msg`${plural(count, { one: '# module', other: '# modules' })}`,
  pageCount: (count: number) => msg`${plural(count, { one: '# page', other: '# pages' })}`,
  loading: msg`Loading…`,
};
