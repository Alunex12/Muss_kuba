import { formatAmount, isOne, type Engine } from './engine.ts';
import { addAmounts } from './names.ts';
import type { Amount, Unit } from './types.ts';

/** One thing to buy. `from` keeps what each dish needs, so adding a dish again replaces its part instead of doubling it. */
export interface ToBuy { id: string; from: { recipeId: string; amounts: { qty: number; unit: Unit }[] }[]; done: boolean }

/** Adds what a dish still needs. Something ticked off that is needed again is no longer ticked. */
export function addToList(list: ToBuy[], recipeId: string, need: Amount[]): ToBuy[] {
  const byId = new Map<string, { qty: number; unit: Unit }[]>();
  for (const a of need) byId.set(a.id, [...(byId.get(a.id) ?? []), { qty: a.qty, unit: a.unit }]);
  // What this dish asked for before no longer counts, for example after changing the servings.
  const rest = list.map((x) => ({ ...x, from: x.from.filter((f) => f.recipeId !== recipeId) })).filter((x) => x.from.length || byId.has(x.id));
  const out = rest.map((x) => { const amounts = byId.get(x.id); byId.delete(x.id); return amounts ? { ...x, done: false, from: [...x.from, { recipeId, amounts }] } : x; });
  return [...out, ...[...byId].map(([id, amounts]) => ({ id, done: false, from: [{ recipeId, amounts }] }))];
}

/** Everything needed of one ingredient, added up. Amounts that can't be compared stay side by side: "200 g and 1 can". */
export function totalOf(x: ToBuy): { qty: number; unit: Unit }[] {
  const out: { qty: number; unit: Unit }[] = [];
  for (const a of x.from.flatMap((f) => f.amounts)) {
    if (!a.qty) continue;
    let sum: { qty: number; unit: Unit } | null = null;
    const at = out.findIndex((b) => { sum = addAmounts(x.id, b, a); return sum !== null; });
    if (at < 0) out.push({ ...a }); else out[at] = sum!;
  }
  return out;
}

/** Nobody can buy half an onion or a third of a can. */
const buyable = (a: { qty: number; unit: Unit }) => (['pcs', 'can', 'slice', 'clove', 'handful'].includes(a.unit) ? { ...a, qty: Math.ceil(a.qty - 0.05) } : a);

/** "3 onions", "200 g rice", or just "salt" when the dishes don't say how much. */
export function lineOf(x: ToBuy, engine: Engine): string {
  const i = engine.ingredient(x.id);
  const all = totalOf(x).map(buyable);
  if (!all.length) return i.many;
  const last = all[all.length - 1]!;
  const name = last.unit === 'can' ? i.many.replace(/^canned /, '') : isOne(last) ? i.one : i.many;
  return `${all.map(formatAmount).join(' and ')} ${name}`;
}

export const dishesOf = (x: ToBuy, engine: Engine): string[] => x.from.flatMap((f) => engine.recipe(f.recipeId)?.title ?? []);
/** What is left to buy, ready to paste in a message. */
export const listAsText = (list: ToBuy[], engine: Engine): string => ['Shopping list', ...list.filter((x) => !x.done).map((x) => `• ${lineOf(x, engine)}`)].join('\n');

/** The latest first. What is already on screen (the first `shown`) keeps its place, so the row doesn't move under a finger. */
export function withRecent(recent: string[], id: string, shown = 4, most = 12): string[] {
  const at = recent.indexOf(id);
  return at >= 0 && at < shown ? recent : [id, ...recent.filter((x) => x !== id)].slice(0, most);
}
