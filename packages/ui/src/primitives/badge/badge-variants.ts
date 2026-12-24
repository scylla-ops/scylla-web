import { cva, type VariantProps } from 'class-variance-authority';

export type BadgeTone =
  | 'primary'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'
  | 'muted'
  | 'running'
  | 'queued'
  | 'passed'
  | 'failed'
  | 'skipped'
  | 'canceled';

/**
 * The fill of each tone. Tailwind reads the source: write each class in full, a class built from the
 * name of the tone has no CSS.
 */
export const BADGE_TINTS: Readonly<Record<BadgeTone, string>> = {
  primary: 'bg-primary/15',
  success: 'bg-success/15',
  warning: 'bg-warning/15',
  destructive: 'bg-destructive/15',
  info: 'bg-info/15',
  muted: 'bg-muted-foreground/15',
  running: 'bg-status-running/15',
  queued: 'bg-status-queued/15',
  passed: 'bg-status-passed/15',
  failed: 'bg-status-failed/15',
  skipped: 'bg-status-skipped/15',
  canceled: 'bg-status-canceled/15',
};

/** The icon has the tone, or its stronger twin where the light theme makes the tone too pale. */
const ICONS: Readonly<Record<BadgeTone, string>> = {
  primary: '[&>svg]:text-primary',
  success: '[&>svg]:text-success',
  warning: '[&>svg]:text-warning-strong',
  destructive: '[&>svg]:text-destructive',
  info: '[&>svg]:text-info',
  muted: '[&>svg]:text-muted-foreground',
  running: '[&>svg]:text-warning-strong',
  queued: '[&>svg]:text-muted-foreground',
  passed: '[&>svg]:text-success',
  failed: '[&>svg]:text-status-failed',
  skipped: '[&>svg]:text-status-skipped',
  canceled: '[&>svg]:text-muted-foreground',
};

const TONES = Object.keys(BADGE_TINTS) as BadgeTone[];

/**
 * Ported from `shadcn/badge.tsx`, with no `overflow-hidden`: a badge fits its content, and a clip
 * cuts the focus ring of a control in it (a copy button). A long text clips itself in a `truncate`
 * span with `-my-px py-px`: the letters go out of their line of 12 px.
 *
 * In a `.ts` rather than the component's `<script module>`: `tsc` only ever
 * sees a `.svelte` file's default export, so anything another `.ts` imports has
 * to live outside it.
 */
export const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border text-xs font-medium leading-none w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow]',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary-hover',
        secondary:
          'border-transparent bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90',
        destructive:
          // Solid in the two themes: the dark theme gives the red fill a dark text (4.5:1).
          'border-transparent bg-destructive text-destructive-foreground [a&]:hover:bg-destructive-hover',
        outline: 'text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        warning: 'border-transparent bg-warning text-warning-foreground [a&]:hover:bg-warning/90',
        // The color is in the fill and the icon. A text in the tone has less than 4.5:1.
        tint: 'border-transparent text-foreground',
      },
      tone: Object.fromEntries(TONES.map(tone => [tone, ''])) as Record<BadgeTone, string>,
      size: {
        sm: 'h-4.5 px-2',
        md: 'h-5.5 px-2.5',
        // A number alone: a circle for one digit.
        count: 'h-4.5 min-w-4.5 px-1 tabular-nums',
      },
    },
    compoundVariants: TONES.map(tone => ({
      variant: 'tint' as const,
      tone,
      class: [BADGE_TINTS[tone], ICONS[tone]],
    })),
    defaultVariants: {
      variant: 'default',
      tone: 'muted',
      size: 'sm',
    },
  },
);

export type BadgeVariant = VariantProps<typeof badgeVariants>['variant'];
export type BadgeSize = NonNullable<VariantProps<typeof badgeVariants>['size']>;
