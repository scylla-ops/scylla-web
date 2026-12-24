let pressed = false;
const waiting = new Set<() => void>();

/**
 * Runs the callbacks that wait, now. For the click that submits: the last typed text becomes a
 * chip before the form reads its values. `SubmitButton` calls it.
 */
export function endPress(): void {
  const runs = [...waiting];
  waiting.clear();
  for (const run of runs) run();
}

const release = () => {
  pressed = false;
  // The click comes right after the release: the layout moves after it, not before.
  setTimeout(() => {
    if (!pressed) endPress();
  }, 0);
};

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (pressed = true), true);
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
  window.addEventListener('dragend', release, true);
}

/**
 * For the blur of a chip field. A press outside the field blurs it, and a chip that appears at once
 * can move the buttons under the pointer: the click then misses. With a press in progress, `run`
 * waits for the click to end. With no press (Tab, a script), it runs now.
 */
export function afterPress(run: () => void): void {
  if (pressed) waiting.add(run);
  else run();
}
