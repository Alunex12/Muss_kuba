import { requireOptionalNativeModule } from 'expo';
import { createCountdowns, type Native } from './countdowns';
import type { Timer } from './session';

/**
 * The timer on the lock screen, drawn by modules/cooking-timer. Android only: elsewhere there is no such module and this does nothing.
 * It is only a picture of the timer. The alarm rings without it, so nothing here may ever throw.
 */
const native = requireOptionalNativeModule<Native>('CookingTimer');
const match = native && createCountdowns(native);

export function setCountdowns(timers: Timer[], dish: string): void {
  try { match?.(timers, dish, Date.now()); } catch (e) { console.error('The countdown on the lock screen failed', e); }
}

/** Tells which step's countdown was tapped, also when the tap opened the app. */
export function onCountdownTapped(open: (step: number) => void): () => void {
  if (!native) return () => {};
  try {
    const first = native.takeStep();
    if (first >= 0) open(first);
    const sub = native.addListener('onOpen', ({ step }) => open(step));
    return () => sub.remove();
  } catch { return () => {}; }
}
