import { msg } from '@lingui/core/macro';

export const widgetStateMessages = {
  loading: msg`Loading`,
  errorTitle: msg`Couldn't load`,
  errorDescription: msg`Something went wrong on the server.`,
  errorRetryIn: (time: string) => msg`Something went wrong on the server. Next try in ${time}.`,
  unreachable: msg`We can't reach the server.`,
  unreachableRetryIn: (time: string) => msg`We can't reach the server. Next try in ${time}.`,
  offlineTitle: msg`You're offline`,
  offlineDescription: msg`This will load as soon as you're back online.`,
  emptyTitle: msg`Nothing to show`,
  emptyDescription: msg`No data matches the period or the scope of this widget.`,
  allClearTitle: msg`All clear`,
  allClearDescription: msg`Nothing needs you now.`,
  lockedTitle: msg`You cannot see this data`,
  lockedDescription: msg`Ask an admin for access.`,
  lockedNeeds: (permission: string) => msg`It needs ${permission}. Ask a workspace admin.`,
  missingTitle: msg`This item is gone`,
  missingDescription: msg`It was deleted, or you no longer have access to it.`,
};
