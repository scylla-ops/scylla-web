import { msg } from '@lingui/core/macro';
import { plural } from '@lingui/core/macro';

export const featureHeaderMessages = {
  selectAll: msg`Select all`,
  clear: msg`Clear`,
  delete: msg`Delete`,
  /** `noun`: the kind of the items, in the form of the count (`countedNoun`). */
  deleteTitle: (selectedCount: number, noun: string) => msg`Delete ${selectedCount} ${noun}?`,
  /** A bulk delete runs: a second one would send the same items again. */
  deleteRunning: msg`The delete is in progress.`,
  notPermitted: msg`You don't have permission to do this.`,
  newEntity: (label: string) => msg`New ${label}`,
  /** `selectedCount`, not `count`: the placeholder name is part of the msgid (see the `.fr` test). */
  itemsDeleted: (selectedCount: number) =>
    msg`${plural(selectedCount, { one: '# item deleted', other: '# items deleted' })}`,
  /** The server refused some items: they stay in the list. */
  itemsPartlyDeleted: (deletedCount: number, failedCount: number) =>
    msg`${plural(deletedCount, { one: '# item deleted', other: '# items deleted' })}, ${plural(failedCount, { one: '# not deleted', other: '# not deleted' })}`,
  selected: (selectedCount: number) =>
    msg`${plural(selectedCount, { one: '# selected', other: '# selected' })}`,
};
