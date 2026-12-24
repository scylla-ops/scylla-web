import { createMutation, createQuery } from '@scylla/core-sdk';
import { createDialogTarget } from '@scylla/ui/state';
import { toRune } from '@scylla/ui/stores';
import { Permission, can } from '@platform/authz';
import { contextStore, scyllaNavigate } from '@platform/context';
import { userQueries } from '@base/features/user';
import {
  canDeleteFragment,
  canPublishVersion,
  fragmentDeleteIssue,
  latestVersion,
  type FragmentAuthor,
  type FragmentEntity,
} from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import {
  canDecideUpstream,
  pendingUpstream,
} from '@base/features/pipeline/domain/structs/fragment-upstream.struct.ts';
import { canPublishToMarketplace } from '@base/features/pipeline/domain/structs/fragment-publication.struct.ts';
import {
  fragmentMutations,
  fragmentQueries,
} from '@base/features/pipeline/presentation/fragment.queries.ts';
import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';

const context = toRune(contextStore);

/** Two versions side by side: the library and the publisher, or two of the library. */
export interface Comparison {
  from: { label: string; version: FragmentEntity['versions'][number] };
  to: { label: string; version: FragmentEntity['versions'][number] };
}

/** Why the pipeline picker opens: to drop the fragment, or to save its next version. */
export type PickerIntent = 'use' | 'publish';

/**
 * The page of a fragment: what the person may do on it, the decisions on the versions of its
 * publisher, and the dialogs it opens.
 */
export const createFragmentDetail = (fragmentId: () => string) => {
  const workspace = $derived(context().workspace);
  const fragmentQuery = createQuery(() => fragmentQueries.byId(workspace.id, fragmentId()));
  const meQuery = createQuery(() => userQueries.me());

  const accept = createMutation(() => fragmentMutations.acceptUpstream());
  const skip = createMutation(() => fragmentMutations.skipUpstream());
  const dismiss = createMutation(() => fragmentMutations.dismissUpstream());
  const detach = createMutation(() => fragmentMutations.detachAsFork());
  const fork = createMutation(() => fragmentMutations.addFromMarketplace());
  const deprecate = createMutation(() => fragmentMutations.deprecateVersion());
  const remove = createMutation(() => fragmentMutations.remove(workspace.id ?? ''));

  const fragment = $derived(fragmentQuery.data);
  const failure = $derived(
    titledLoadFailureOf(fragmentQuery, libraryMessages.fragmentLoadError, {
      message: libraryMessages.notFound,
      codes: ['NOT_FOUND', 'PERMISSION_DENIED'],
    }),
  );
  const me = $derived<FragmentAuthor | undefined>(
    meQuery.data && {
      id: meQuery.data.id,
      name: meQuery.data.displayName || meQuery.data.username,
    },
  );
  const person = $derived({ id: me?.id ?? '', admin: can(Permission.UPDATE_WORKSPACE) });
  const pending = $derived(fragment ? pendingUpstream(fragment) : null);

  /** The version that the publish dialog makes public. */
  const publishing = createDialogTarget<number>();
  const comparison = createDialogTarget<Comparison>();
  const picker = createDialogTarget<PickerIntent>();

  return {
    /** Set only with no fragment to show. */
    get failure() {
      return failure;
    },
    get fragment() {
      return fragment;
    },
    get workspaceName() {
      return workspace.name ?? '';
    },
    /** The scope of the public names of the workspace. */
    get scope() {
      return workspace.slug ?? '';
    },
    get me() {
      return me;
    },
    get pending() {
      return pending;
    },
    get canPublishVersion() {
      return !!fragment && !!me && canPublishVersion(fragment, person);
    },
    get canPublishToMarketplace() {
      return !!fragment && !!me && canPublishToMarketplace(fragment, person);
    },
    get canDelete() {
      return !!fragment && !!me && canDeleteFragment(fragment, person);
    },
    get deleteIssue() {
      return fragment ? fragmentDeleteIssue(fragment) : null;
    },
    get deleting() {
      return remove.isPending;
    },
    get canDecideUpstream() {
      return canDecideUpstream(person);
    },
    get busy() {
      return (
        accept.isPending ||
        skip.isPending ||
        dismiss.isPending ||
        detach.isPending ||
        fork.isPending
      );
    },

    publishing,
    comparison,
    picker,

    accept(version: number) {
      if (fragment) accept.mutate({ id: fragment.id, version });
    },
    skip(version: number) {
      if (fragment) skip.mutate({ id: fragment.id, version });
    },
    dismiss() {
      if (fragment) dismiss.mutate(fragment.id);
    },
    detach() {
      if (fragment) detach.mutate(fragment.id);
    },
    get deprecating() {
      return deprecate.isPending;
    },
    deprecate(version: number, onDone?: () => void) {
      if (fragment) deprecate.mutate({ id: fragment.id, version }, { onSuccess: () => onDone?.() });
    },
    /** The library opens: the page of the fragment no longer exists. */
    remove(onDone: () => void) {
      if (!fragment || fragmentDeleteIssue(fragment)) return;
      remove.mutate(fragment, {
        onSuccess: () => {
          onDone();
          scyllaNavigate.goToWorkspaceRoute('library');
        },
      });
    },

    /** A new fork from the release of the publisher, beside this one: its page opens. */
    forkUpstream() {
      if (!fragment?.source || !pending || !me) return;
      fork.mutate(
        {
          workspaceId: fragment.workspaceId,
          mode: 'forked',
          name: `${fragment.name}-v${pending.number}`,
          description: fragment.description,
          tags: fragment.tags,
          package: fragment.source.package,
          version: pending,
          newer: [],
          author: me,
        },
        { onSuccess: created => scyllaNavigate.goToWorkspaceRoute(`library/${created.id}`) },
      );
    },

    /** The latest version of the library beside the release of the publisher. */
    compareUpstream(fromLabel: string, toLabel: string) {
      if (!fragment || !pending) return;
      comparison.open({
        from: { label: fromLabel, version: latestVersion(fragment) },
        to: { label: toLabel, version: pending },
      });
    },
  };
};

export type FragmentDetail = ReturnType<typeof createFragmentDetail>;
