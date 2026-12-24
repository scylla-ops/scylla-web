import { navigateTo } from '@platform/context';
import { createMutation, createQuery } from '@scylla/core-sdk';
import { createFeatureSelection, type FeatureSelection } from '@scylla/ui/state';
import {
  titledLoadFailureOf,
  type LoadFailure,
} from '@shared/presentation/presenters/load-failure.presenter.ts';
import type {
  NotificationEntity,
  NotificationFilter,
} from '../../../domain/entities/notification.entity.ts';
import { notificationMessages } from '../../messages/notifications.messages.ts';
import { notificationMutations, notificationQueries } from '../../notifications.queries.ts';
import { viewOfRow } from '../../presenters/kind-views.ts';
import { pageKey } from '../../presenters/page-keys.ts';

const PAGE_SIZE = 25;

/** No row is active until a key moves to one. */
const NO_ROW = -1;

/**
 * One list, on its pages. A new filter needs a new state: it starts on its first page, with no
 * selection. Construct it during component initialisation: `createQuery` and the selection need
 * an owner.
 */
export class NotificationsPageState {
  /** The selected rows of the page on the screen: a row that leaves the list is not in it. */
  public readonly selection: FeatureSelection;
  public activeIndex = $state(NO_ROW);
  /** The token of each page up to the one on the screen. */
  private tokens = $state<string[]>(['']);

  private readonly list;
  private readonly read = createMutation(() => notificationMutations.markRead());
  private readonly done = createMutation(() => notificationMutations.setDone());

  constructor(
    filter: () => NotificationFilter,
    private readonly slug: () => string | null,
  ) {
    this.list = createQuery(() =>
      notificationQueries.list(filter(), PAGE_SIZE, this.tokens.at(-1) ?? ''),
    );
    this.selection = createFeatureSelection('notifications', () => this.rows.map(row => row.id));
  }

  get rows(): readonly NotificationEntity[] {
    return this.list.data?.items ?? [];
  }

  get isLoading(): boolean {
    return this.list.isLoading && !this.failure;
  }

  /** The list did not load. While it is read again, the error state stays. */
  get failure(): LoadFailure | undefined {
    return titledLoadFailureOf(this.list, notificationMessages.loadFailed);
  }

  get hasPrevious(): boolean {
    return this.tokens.length > 1;
  }

  get hasNext(): boolean {
    return !!this.list.data?.nextToken;
  }

  get activeId(): string | null {
    return this.rows[this.activeIndex]?.id ?? null;
  }

  nextPage = (): void => {
    const token = this.list.data?.nextToken;
    if (!token) return;
    this.tokens = [...this.tokens, token];
    this.resetRows();
  };

  previousPage = (): void => {
    if (!this.hasPrevious) return;
    this.tokens = this.tokens.slice(0, -1);
    this.resetRows();
  };

  toggleAll = (): void => {
    if (this.selection.allSelected) this.selection.clearSelection();
    else this.selection.selectAll();
  };

  markSelected = (read: boolean): void => {
    this.read.mutate({ ids: this.selection.selectedIds, read });
    this.selection.clearSelection();
  };

  setSelectedDone = (done: boolean): void => {
    this.done.mutate({ ids: this.selection.selectedIds, done });
    this.selection.clearSelection();
  };

  onKey = (event: KeyboardEvent): void => {
    const action = pageKey(event);
    if (!action) return;
    if (action === 'next' || action === 'previous') {
      event.preventDefault();
      this.move(action === 'next' ? 1 : -1);
      return;
    }
    const row = this.rows[this.activeIndex];
    if (!row) return;
    event.preventDefault();
    if (action === 'open') this.open(row);
    if (action === 'read' && !row.needsAction) {
      this.read.mutate({ ids: [row.id], read: !row.read });
    }
    if (action === 'done') this.done.mutate({ ids: [row.id], done: !row.done });
    if (action === 'select') this.selection.select(row.id);
  };

  private move(step: number): void {
    const last = Math.max(this.rows.length - 1, 0);
    this.activeIndex = Math.min(Math.max(this.activeIndex + step, 0), last);
  }

  private open(row: NotificationEntity): void {
    const { href } = viewOfRow(row, this.slug());
    if (!href) return;
    if (!row.read && !row.needsAction) this.read.mutate({ ids: [row.id], read: true });
    navigateTo(href);
  }

  private resetRows(): void {
    this.selection.clearSelection();
    this.activeIndex = NO_ROW;
  }
}
