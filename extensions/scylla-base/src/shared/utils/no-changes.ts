import { t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import { sharedFormMessages } from '@shared/presentation/messages/form.messages.ts';

/**
 * Save with nothing changed: the button is active, no call goes to the server, and this says why.
 * One toast at a time.
 */
export const tellNoChanges = (): void => {
  toast.info(t(sharedFormMessages.noChanges), { id: 'no-changes' });
};
