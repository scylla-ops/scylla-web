import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Ported from `shadcn/button.tsx`. The class strings are copied verbatim, on
 * purpose: the design survives the migration because Tailwind does not care
 * which framework emitted the markup.
 *
 * Changed for the contrast (RGAA 3.2, 3.3, 10.7): the focus ring is solid and set off from the
 * button, so it keeps 3:1 against the page (a 50 % ring gave 2:1); a hovered fill is a darker
 * token, not a transparency that dropped the text under 4.5:1.
 */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer disabled:cursor-not-allowed disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive-hover focus-visible:ring-destructive',
        outline: 'border border-border bg-transparent hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'text-foreground hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
        'ghost-destructive':
          'text-destructive hover:bg-destructive-subtle hover:text-destructive-hover focus-visible:ring-destructive',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-8 px-3 py-1.5 has-[>svg]:px-2.5',
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-7 gap-1.5 rounded-md px-2.5 has-[>svg]:px-2',
        lg: 'h-9 rounded-lg px-4 has-[>svg]:px-3',
        icon: 'size-8',
        'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-7',
        'icon-lg': 'size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/** The hover of a pending button: the look at rest, as a disabled button has no hover. */
export const PENDING_BUTTON_CLASS: Record<NonNullable<ButtonVariant>, string> = {
  default: 'cursor-not-allowed opacity-50 hover:bg-primary',
  destructive: 'cursor-not-allowed opacity-50 hover:bg-destructive',
  outline: 'cursor-not-allowed opacity-50 hover:bg-transparent hover:text-inherit',
  secondary: 'cursor-not-allowed opacity-50 hover:bg-secondary',
  ghost:
    'cursor-not-allowed opacity-50 hover:bg-transparent hover:text-foreground dark:hover:bg-transparent',
  'ghost-destructive':
    'cursor-not-allowed opacity-50 hover:bg-transparent hover:text-destructive',
  link: 'cursor-not-allowed opacity-50 hover:no-underline',
};

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];
export type ButtonSize = VariantProps<typeof buttonVariants>['size'];
