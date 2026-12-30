/**
 * `@scylla/ui/styles.css` handles the CSS animations; a Svelte transition runs in JavaScript
 * and must ask here. Not cached: the preference can change while the app is open. Two sources:
 * the setting of the OS, and the setting of the app (`data-motion="reduce"`, `motion.store.ts`).
 */
export const prefersReducedMotion = (): boolean =>
  (typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-motion') === 'reduce') ||
  (typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export const motionDuration = (duration: number): number =>
  prefersReducedMotion() ? 0 : duration;
