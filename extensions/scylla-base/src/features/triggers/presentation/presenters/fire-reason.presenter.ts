import { t } from '@scylla/ui/i18n';
import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

/**
 * The reason of the server for a cron fire that made no job, because a job of its trigger still
 * waited for an agent (`FIRE_STATUS_SKIPPED`). The server writes it in English.
 */
const STILL_WAITS = 'A run of this trigger still waits for an agent';

/**
 * The reason of a skipped fire in the language of the reader when this build knows it, else as
 * the server wrote it: the conditions of a webhook that did not match.
 */
export const skipReasonText = (reason: string): string =>
  reason === STILL_WAITS ? t(triggersMessages.stillWaits) : reason;
