/**
 * The heights of the rows of the roles table, in px: the skeletons draw their rows with them. A
 * role row is a list row: its name, then its level and its description on one line.
 */
export const ROLE_SKELETON_ROW_PX = 56;
/** The header row of the table: the one of each table. */
export const ROLE_HEADER_ROW_PX = 32;
/** The label row of a group of roles (the administration page). */
export const ROLE_GROUP_ROW_PX = 36;

/** Under this width of the box, the roles are cards: the table cuts their names there. */
export const ROLE_CARDS_BELOW_PX = 800;

/** The card of a role in a narrow box, where the table does not fit. */
export const ROLE_CARD_CLASS =
  'relative flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm hover:bg-muted/40';
/** Its height, in px, for the skeletons. */
export const ROLE_SKELETON_CARD_PX = 134;
