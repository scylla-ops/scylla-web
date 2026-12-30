import { describe, it, expect, afterEach, vi } from 'vitest';
import { prefersReducedMotion } from '../../motion/reduced-motion.ts';
import {
  getMotionPreference,
  MOTION_STORAGE_KEY,
  setMotionPreference,
  subscribeToMotion,
} from '../motion.store.ts';

afterEach(() => {
  setMotionPreference('system');
  localStorage.clear();
});

describe('the motion preference', () => {
  it('follows the operating system until the person chooses', () => {
    expect(getMotionPreference()).toBe('system');
    expect(document.documentElement).not.toHaveAttribute('data-motion');
  });

  it('marks the document when the person reduces the motion, whatever the OS says', () => {
    setMotionPreference('reduce');

    expect(document.documentElement).toHaveAttribute('data-motion', 'reduce');
    expect(prefersReducedMotion()).toBe(true);
  });

  it('removes the mark when the person follows the OS again', () => {
    setMotionPreference('reduce');
    setMotionPreference('system');

    expect(document.documentElement).not.toHaveAttribute('data-motion');
    expect(prefersReducedMotion()).toBe(false);
  });

  it('keeps each choice on this device, also "system", so it replaces the choice of another device', () => {
    setMotionPreference('reduce');
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe('reduce');

    setMotionPreference('system');
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe('system');
  });

  it('tells its listeners of a change only', () => {
    const listener = vi.fn();
    const stop = subscribeToMotion(listener);

    setMotionPreference('reduce');
    setMotionPreference('reduce');
    stop();
    setMotionPreference('system');

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
