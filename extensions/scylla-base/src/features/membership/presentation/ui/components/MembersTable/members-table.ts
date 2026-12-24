import { TABLE_NAME_COLUMN_CLASS } from '@scylla/ui/primitives';

/**
 * The columns in a frame below 768 px (`@container`), where the date of the member has no column.
 * At each width, the workspace roles have the room of the longest built-in one ("Administrateur
 * d'espace de travail"); a longer chip ends with an ellipsis, and a long name takes two lines.
 */
export const MEMBER_COLUMN_CLASS = `${TABLE_NAME_COLUMN_CLASS} @max-3xl:w-[32%]`;
export const WORKSPACE_ROLES_COLUMN_CLASS = 'min-w-[236px] @max-3xl:w-[33%] @max-3xl:max-w-0';
export const PROJECT_ROLES_COLUMN_CLASS = '@max-3xl:w-1/4 @max-3xl:max-w-0';
