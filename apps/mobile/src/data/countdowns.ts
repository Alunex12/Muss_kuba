import { countdownText, countdownTitle, timerId, type Timer } from './session.ts';

/** modules/cooking-timer. */
export interface Native {
  /** False when it couldn't be shown, for example while notifications aren't allowed yet. */
  show(id: string, title: string, text: string, end: number, step: number): boolean;
  hide(id: string): void;
  shown(): string[];
  takeStep(): number;
  addListener(event: 'onOpen', tell: (e: { step: number }) => void): { remove(): void };
}

/** Makes the countdowns on the lock screen match the timers. */
export function createCountdowns(native: Pick<Native, 'show' | 'hide' | 'shown'>) {
  /** What was last shown. One that someone swiped away isn't put back until its timer changes. */
  const known = new Map<string, string>();
  return (timers: Timer[], dish: string, now: number): void => {
    const want = new Map(timers.filter((t) => t.end > now).map((t) => [timerId(t), t]));
    for (const id of new Set([...known.keys(), ...native.shown()])) if (!want.has(id)) { native.hide(id); known.delete(id); }
    for (const [id, t] of want) {
      const [title, text] = [countdownTitle(t, dish), countdownText(t)];
      if (known.get(id) === `${title}|${text}`) continue;
      if (native.show(id, title, text, t.end, t.step)) known.set(id, `${title}|${text}`);
    }
  };
}
