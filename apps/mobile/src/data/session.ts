import { cueText, type Cue, type Overrides, type ResolvedRecipe } from '@musskuba/core';

/** A timer is only an end time, so it stays right when the phone sleeps, another app is open or this one was closed. */
export interface Timer { step: number; end: number; minutes: number; /** When to stir or turn while it runs. */ cue?: Cue }

/** The dish being cooked. Saved on the phone, so nothing is lost when the app closes. */
export interface Session {
  recipeId: string;
  servings: number;
  overrides: Overrides;
  step: number;
  /** Jobs ticked off in the first step. */
  ticked: number[];
  timers: Timer[];
  savedAt: number;
}

/** After this long, nobody is still cooking. */
const FORGET = 24 * 60 * 60_000;
/** A finished timer rings this long at most, then stays on screen in silence. */
export const RING_FOR = 60_000;

export const running = (s: Session | null | undefined, now: number): Timer[] => (s?.timers ?? []).filter((t) => t.end > now);
export const finished = (s: Session | null | undefined, now: number): Timer[] => (s?.timers ?? []).filter((t) => t.end <= now);
export const timerId = (t: Timer): string => `timer-${t.step}-${t.end}`;

/** Finished in the last few seconds, so it should ring here. One that ended while the app was away has already rung as a notification. */
export const justFinished = (t: Timer, now: number): boolean => t.end <= now && now - t.end < 5000;

export const withTimer = (s: Session, step: number, minutes: number, now: number, cue?: Cue): Session =>
  ({ ...s, timers: [...s.timers.filter((t) => t.step !== step), { step, minutes, end: now + minutes * 60_000, ...(cue ? { cue } : {}) }] });

/** The moments to stir or turn. None in the last 20 seconds: the timer itself is about to ring. */
export function cueTimes(t: Timer): number[] {
  if (!t.cue || !(t.cue.every > 0)) return [];
  const start = t.end - t.minutes * 60_000;
  const out: number[] = [];
  for (let at = start + t.cue.every * 60_000; at < t.end - 20_000 && out.length < 60; at += t.cue.every * 60_000) { out.push(at); if (t.cue.once) break; }
  return out;
}
/** "Stir now" stays on screen this long. */
const SHOW_CUE = 15_000;
export const cueDue = (t: Timer, now: number): number | undefined => cueTimes(t).find((at) => at <= now && now - at < SHOW_CUE);
export const cueNext = (t: Timer, now: number): number | undefined => cueTimes(t).find((at) => at > now);
export const cueId = (t: Timer, at: number): string => `cue-${t.step}-${at}`;
export const withoutTimer = (s: Session, step: number): Session => ({ ...s, timers: s.timers.filter((t) => t.step !== step) });

export const clock = (ms: number): string => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const [h, m, sec] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, String(t % 60).padStart(2, '0')];
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

/** Writes down every swap in use, so adding something to the kitchen halfway through doesn't change the dish. */
export const pinned = (r: ResolvedRecipe): Overrides =>
  Object.fromEntries(r.lines.flatMap((l): [string, string][] => (l.sub ? [[l.line.id, l.sub.id]] : l.amounts.length ? [[l.line.id, 'original']] : [])));

/** Reads a saved session, or nothing when it is damaged or from another day. */
export function tidySession(x: unknown, now: number = Date.now()): Session | null {
  const s = x as Partial<Session> | null;
  const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
  if (!s || typeof s !== 'object' || typeof s.recipeId !== 'string' || !whole(s.step) || typeof s.savedAt !== 'number') return null;
  const timers = (Array.isArray(s.timers) ? s.timers : []).filter((t) => t && whole(t.step) && Number.isFinite(t.end) && Number.isFinite(t.minutes))
    .map(({ cue, ...t }) => (cue && (cue.do === 'stir' || cue.do === 'turn') && typeof cue.every === 'number' && cue.every > 0 ? { ...t, cue } : t));
  if (now - Math.max(s.savedAt, ...timers.map((t) => t.end)) > FORGET) return null;
  return {
    recipeId: s.recipeId, step: s.step, savedAt: s.savedAt, timers, servings: whole(s.servings) && s.servings > 0 ? s.servings : 2,
    overrides: s.overrides && typeof s.overrides === 'object' ? s.overrides : {}, ticked: Array.isArray(s.ticked) ? s.ticked.filter(whole) : [],
  };
}

/** The clock on the phone: "19:42". */
export const timeOf = (at: number): string => { const d = new Date(at); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** For the countdown on the lock screen. Android draws the running clock itself, so the text only says what doesn't change. */
export const countdownTitle = (t: Timer, dish: string): string => `Step ${t.step + 1}: ${dish}`;
export function countdownText(t: Timer): string {
  const first = cueTimes(t)[0];
  const cue = !t.cue || first === undefined ? '' : t.cue.once ? `Turn over at ${timeOf(first)}. ` : `${cueText(t.cue)}. `;
  return `${cue}Ready at ${timeOf(t.end)}.`;
}
