import type { LucideIcon } from '../../icon.ts';

/** `default`: the state is the whole list of a page or of a section. `compact`: see `EmptyState`. */
export type EmptyStateSize = 'default' | 'compact';

/** The main action of an empty list: add the first item, or start the first run. */
export interface EmptyStateAction {
  label: string;
  onSelect: () => void;
  /** `Plus` by default: the action adds an item. */
  icon?: LucideIcon;
}
