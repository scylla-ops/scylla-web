import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import { CARD_LAYOUT_WIDTH_PX, type DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
import { jobGitMessages } from '@base/features/jobs/presentation/messages/job-git.messages.ts';

/** The height of the card of a job that ran: its duration goes on one more line below 400 px. */
const JOB_SKELETON_CARD = 'h-[160px] @min-[400px]:h-[134px]';
/** The same card with its Source line, 50 px with the gap. */
const JOB_SOURCE_SKELETON_CARD = 'h-[210px] @min-[400px]:h-[184px]';
/** The `cardLayoutWidthOf` of the columns with Source. */
const JOB_SOURCE_CARDS_BELOW_PX = 790;

/** The cards of the skeleton of the list, for `ListSkeleton`. */
export const jobSkeletonCard = (
  withSource: boolean,
): { rowClass: string; cardsBelow: number } =>
  withSource
    ? { rowClass: JOB_SOURCE_SKELETON_CARD, cardsBelow: JOB_SOURCE_CARDS_BELOW_PX }
    : { rowClass: JOB_SKELETON_CARD, cardsBelow: CARD_LAYOUT_WIDTH_PX };

export interface JobCells {
  status: Snippet<[JobEntity]>;
  id: Snippet<[JobEntity]>;
  source: Snippet<[JobEntity]>;
  timeline: Snippet<[JobEntity]>;
  created: Snippet<[JobEntity]>;
  actions: Snippet<[JobEntity]>;
}

/**
 * `withSource`: at least one job has a commit. A pipeline with no repository has no Source column.
 * The status grows first: at 236 px, each label and « en file : en attente d'un runner » are whole.
 * The columns with no size share the rest.
 */
export const jobColumns = (
  cells: JobCells,
  { withSource }: { withSource: boolean },
): DataTableColumn<JobEntity>[] => [
  {
    accessorKey: 'status',
    header: t(jobsMessages.status),
    cell: ({ row }) => renderSnippet(cells.status, row.original),
    size: 236,
    // The short statuses fit whole, in each language, beside the shape: « En attente ».
    minSize: 148,
    meta: { card: 'title', align: 'left' },
  },
  {
    accessorKey: 'id',
    header: t(jobsMessages.jobId),
    cell: ({ row }) => renderSnippet(cells.id, row.original),
    ...(withSource ? { size: 116 } : {}),
    // The short ID (67), the gap (8) and the copy button of 24 px, in px-2.
    minSize: 116,
    // Not a title of the card: the status and its reason need the whole width.
    meta: { card: 'meta', align: 'left', class: 'px-2' },
  },
  ...(withSource
    ? [
        {
          id: 'source',
          header: t(jobGitMessages.source),
          cell: ({ row }) => renderSnippet(cells.source, row.original),
          minSize: 200,
          meta: { card: 'body' },
        } satisfies DataTableColumn<JobEntity>,
      ]
    : []),
  {
    id: 'timeline',
    header: t(jobsMessages.timeline),
    cell: ({ row }) => renderSnippet(cells.timeline, row.original),
    ...(withSource ? { size: 160 } : {}),
    minSize: 116,
    meta: { card: 'body' },
  },
  {
    accessorKey: 'createdAt',
    header: t(jobsMessages.created),
    cell: ({ row }) => renderSnippet(cells.created, row.original),
    // Two lines: when the job was made, then how long it ran.
    size: 96,
    minSize: 96,
    meta: { card: 'meta', class: 'px-2' },
  },
  {
    id: 'actions',
    header: t(jobsMessages.actions),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // `RowActions`: View (32), the gap (4) and the menu (32), in px-4.
    size: 100,
    minSize: 100,
    meta: { align: 'right', card: 'actions', srOnlyHeader: true },
  },
];
