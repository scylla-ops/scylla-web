import { createSubscriber } from 'svelte/reactivity';

/**
 * The choice of the person: `system` follows the setting of the OS, `reduce` stops the motion of
 * the app whatever the OS says (RGAA 13.8: the person can stop what moves).
 */
export type MotionPreference = 'system' | 'reduce';

/** The choice on this device. `user-preferences.ts` of scylla-base syncs it with the server. */
export const MOTION_STORAGE_KEY = 'scylla-motion';

/**
 * `reduce` sets `data-motion="reduce"` on `<html>`. `styles.css` reads it with the media query
 * `prefers-reduced-motion`, and `prefersReducedMotion()` reads it for the motion in JavaScript.
 */
export const MOTION_ATTRIBUTE = 'data-motion';

const hasDocument = typeof document !== 'undefined';

export const isMotionPreference = (value: unknown): value is MotionPreference =>
  value === 'system' || value === 'reduce';

const preferenceInStorage = (): MotionPreference => {
  if (typeof localStorage === 'undefined') return 'system';
  const stored = localStorage.getItem(MOTION_STORAGE_KEY);
  return isMotionPreference(stored) ? stored : 'system';
};

let preference: MotionPreference = preferenceInStorage();

const applyToDocument = (): void => {
  if (!hasDocument) return;
  if (preference === 'reduce') document.documentElement.setAttribute(MOTION_ATTRIBUTE, 'reduce');
  else document.documentElement.removeAttribute(MOTION_ATTRIBUTE);
};
// When the module loads: the entry chunk imports it, before the first page.
applyToDocument();

const listeners = new Set<() => void>();

export const getMotionPreference = (): MotionPreference => preference;

export const subscribeToMotion = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Stores the choice for this device and applies it at once. */
export const setMotionPreference = (next: MotionPreference): void => {
  // `system` is a choice too: it must replace a `reduce` of another device at the next sync.
  if (typeof localStorage !== 'undefined') localStorage.setItem(MOTION_STORAGE_KEY, next);
  if (next === preference) return;
  preference = next;
  applyToDocument();
  listeners.forEach(listener => listener());
};

const trackMotion = createSubscriber(update => subscribeToMotion(update));

/** Reactive. */
export const currentMotionPreference = (): MotionPreference => {
  trackMotion();
  return preference;
};
