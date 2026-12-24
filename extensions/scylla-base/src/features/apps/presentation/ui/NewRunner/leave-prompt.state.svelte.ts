import { scyllaNavigate } from '@platform/context';
import { t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import { holdLeave } from '@shared/presentation/ui/UnsavedChanges/hold-leave.effect.svelte.ts';
import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
import { addRunnerMessages as messages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';
import { runnersListMessages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';
import { connectPath } from './new-runner.state.svelte.ts';

interface LeavePromptInput {
  /** The prompt opens on a leave only while this is `true`. */
  active: boolean;
  runner: Pick<AppEntity, 'id' | 'name'> | null;
  deleting: boolean;
  /** Deletes the runner. A failure keeps the prompt open: its toast tells why. */
  remove: () => Promise<unknown>;
}

/**
 * The question before the user leaves a runner that no machine joined: stay, keep the runner for
 * later, or delete it. Nothing is deleted without this choice.
 */
export const createLeavePrompt = (input: () => LeavePromptInput) => {
  let pending = $state<(() => void) | null>(null);

  holdLeave(
    () => input().active,
    leave => (pending = leave),
  );

  const go = () => {
    const leave = pending;
    pending = null;
    leave?.();
  };

  return {
    get open() {
      return pending !== null;
    },
    get deleting() {
      return input().deleting;
    },
    stay() {
      if (!input().deleting) pending = null;
    },
    keep() {
      const runner = input().runner;
      go();
      if (!runner) return;
      toast.success(t(messages.kept(runner.name)), {
        description: t(messages.keptBody),
        action: {
          label: t(runnersListMessages.finishSetup),
          onClick: () => scyllaNavigate.goToWorkspaceRoute(connectPath(runner.id)),
        },
      });
    },
    delete() {
      if (!input().runner || input().deleting) return;
      input()
        .remove()
        .then(go)
        .catch(() => undefined);
    },
  };
};
