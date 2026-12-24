/** A checkbox that is always on: a muted check that does not fade. */
export const ALWAYS_ON_CLASS =
  'disabled:opacity-100 data-[state=checked]:border-transparent data-[state=checked]:bg-muted data-[state=checked]:text-muted-foreground dark:data-[state=checked]:bg-muted';

/**
 * The width of the box, in px, below which the areas are a list: seven columns of actions with
 * their longest names ("Supprimer", "Approuver") and 160 px for the area do not fit in it.
 */
export const PERMISSION_CARDS_BELOW_PX = 560;
