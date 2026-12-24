/**
 * Most screens save a moment after the last change, so dragging or typing doesn't save at every step.
 * Each registers how to save at once here, so closing the app or the campaign in that moment loses nothing.
 */
const waiting = new Set<() => unknown>();

/** Call `save` before the app or campaign closes. It must do nothing when nothing is waiting. Returns how to stop. */
export function beforeClosing(save: () => unknown): () => void {
  waiting.add(save);
  return () => { waiting.delete(save); };
}

/** Save everything that is still waiting. One failed save doesn't stop the others. */
export async function saveWaiting(): Promise<void> {
  // A box that is still being typed in only passes its text on when it is left.
  if (typeof document !== 'undefined') (document.activeElement as HTMLElement | null)?.blur?.();
  await Promise.allSettled([...waiting].map(async (save) => save()));
}
