import { joinWords, type Engine } from './engine.ts';
import type { ResolvedRecipe } from './types.ts';

/** Ingredients to use soon: an ingredient id with the last day someone wants to use it, "2026-12-31", or '' without a date. */
export type Soon = Record<string, string>;

const parts = (day: string) => /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)?.slice(1).map(Number) as [number, number, number] | undefined;
const pad = (n: number, to = 2) => String(n).padStart(to, '0');
/** A real day of the calendar: not 31 February. */
export const isDay = (day: unknown): day is string => {
  const p = typeof day === 'string' ? parts(day) : undefined;
  if (!p) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
};
/** The day it is where the phone is. */
export const dayOf = (at: Date | number): string => { const d = new Date(at); return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const addDays = (day: string, n: number): string => { const [y, m, d] = parts(day)!; const x = new Date(Date.UTC(y, m - 1, d + n)); return `${pad(x.getUTCFullYear(), 4)}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
export const daysUntil = (day: string, today: string): number => { const [a, b] = [parts(day)!, parts(today)!]; return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86_400_000); };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayText = (day: string): string => { const [, m, d] = parts(day)!; return `${d} ${MONTHS[m - 1]}`; };

/** "January 2027", for "2027-01". */
export const monthText = (month: string): string => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
/** The days of a month in weeks, with null around them. `first` is the day a week starts on: 0 is Monday. */
export function monthGrid(month: string, first = 0): (string | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6 - first + 7) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`)];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => cells[w * 7 + d] ?? null));
}

export const isPast = (by: string, today: string): boolean => by !== '' && daysUntil(by, today) < 0;
export function soonText(by: string, today: string): string {
  if (!by) return 'Use soon';
  const n = daysUntil(by, today);
  return n < 0 ? 'Past your date' : n === 0 ? 'Use today' : n === 1 ? 'Use by tomorrow' : `${n} days left`;
}
/** The same in a word or two, for the badge on a plate. */
export function soonBadge(by: string, today: string): string {
  if (!by) return 'Soon';
  const n = daysUntil(by, today);
  return n < 0 ? 'Past' : n === 0 ? 'Today' : n === 1 ? '1 day' : `${n} days`;
}

/**
 * How much each one counts when dishes are ranked. More than a week away can wait.
 * Past its date counts for nothing: only the person can tell if it is still good, so no dish is pushed for it.
 */
export function urgency(soon: Soon, today: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, by] of Object.entries(soon)) {
    const n = by ? daysUntil(by, today) : 3;
    if (n >= 0 && n <= 7) out[id] = n <= 1 ? 4 : n <= 3 ? 3 : 2;
  }
  return out;
}
/** What this dish would use of it. An optional sprinkle doesn't count. */
export const soonIn = (r: ResolvedRecipe, urgent: Record<string, number>): string[] =>
  [...new Set(r.lines.filter((l) => l.line.role !== 'optional' && (l.status === 'have' || l.status === 'swapped')).flatMap((l) => l.amounts.map((a) => a.id)))]
    .filter((id) => id in urgent).sort((a, b) => urgent[b]! - urgent[a]!);

/** Why a dish is suggested: "Uses 6 things you have, 1 swap". Empty when there is nothing to say. */
export function whyDish(r: ResolvedRecipe, engine: Engine, pantry: string[], staples: string[], urgent: Record<string, number> = {}): string {
  const mine = new Set(pantry.filter((id) => !staples.includes(id)));
  const used = new Set(r.lines.filter((l) => l.status === 'have' || l.status === 'swapped').flatMap((l) => l.amounts.map((a) => a.id)));
  const first = soonIn(r, urgent).filter((id) => pantry.includes(id));
  const named = first.slice(0, 2);
  const n = [...used].filter((id) => mine.has(id) && !named.includes(id)).length;
  // Naming what has to be finished makes the line long enough. The swaps are in the line above it.
  if (named.length) return `Helps finish your ${joinWords(named.map((id) => engine.ingredient(id).many))}${n ? `, uses ${n} more ${n === 1 ? 'thing' : 'things'}` : ''}`;
  const swaps = r.swaps.length ? `, ${r.swaps.length} ${r.swaps.length === 1 ? 'swap' : 'swaps'}` : '';
  return n ? `Uses ${n} ${n === 1 ? 'thing' : 'things'} you have${swaps}` : '';
}
