import { cva, type VariantProps } from 'class-variance-authority';

export const SIDEBAR_MOTION = 'duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]';

/** The labels of the rail move this far on the x axis: in from the left, out to the left. */
export const RAIL_LABEL_SHIFT_PX = 8;
/** All the labels go together when the rail closes. */
export const RAIL_LABEL_EXIT_MS = 120;
/** The delay of the first label (step 0, the brand) when the rail opens. */
export const RAIL_LABEL_FIRST_DELAY_MS = 30;
/** The delay between two steps when the rail opens. */
export const RAIL_LABEL_STAGGER_MS = 20;
/** The steps above this one start together: a long rail does not wait more. */
export const RAIL_LABEL_MAX_STEP = 7;

/**
 * Hides a label on the icon rail. When the rail opens, each label fades in and slides in from
 * the left (`ENTER_MS`, `ENTER_EASING`) after a delay of its step: the CSS variable
 * `--rail-step` of the label or of a parent (no variable is step 0). When the rail closes, all
 * the labels go together. Out of a rail `group`, the label stays still and visible.
 *
 * Tailwind reads the class names as plain text: the string stays a literal. The constants above
 * hold its values, and `sidebar-variants.test.ts` keeps the two equal.
 */
export const SIDEBAR_FADE =
  'whitespace-nowrap transition-[opacity,translate] duration-[120ms] ease-out motion-reduce:transition-none group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:-translate-x-2 group-data-[state=expanded]:duration-200 group-data-[state=expanded]:ease-[cubic-bezier(0.33,1,0.68,1)] group-data-[state=expanded]:delay-[calc(30ms_+_20ms_*_min(var(--rail-step,0),7))]';

export const sidebarMenuButtonVariants = cva(
  'peer/menu-button flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm outline-hidden ring-sidebar-ring transition-[width,height,padding] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 group-has-data-[sidebar=menu-action]/menu-item:pr-8 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[state=open]:hover:bg-sidebar-accent data-[state=open]:hover:text-sidebar-accent-foreground [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        outline:
          'bg-background shadow-[0_0_0_1px_hsl(var(--sidebar-border))] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_hsl(var(--sidebar-accent))]',
      },
      size: {
        default: 'h-8 text-sm',
        sm: 'h-7 text-xs',
        lg: 'h-12 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type SidebarMenuButtonVariant = NonNullable<
  VariantProps<typeof sidebarMenuButtonVariants>['variant']
>;
export type SidebarMenuButtonSize = NonNullable<
  VariantProps<typeof sidebarMenuButtonVariants>['size']
>;
