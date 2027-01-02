import { formatAmount, isOne, type Engine } from './engine.ts';
import { matchIngredient, parseLine } from './import.ts';
import { splitAmounts } from './lines.ts';
import { addAmounts, normalize, singular, splitPair } from './names.ts';
import type { Amount, Category, Ingredient, Unit } from './types.ts';

/** One thing to buy. `from` keeps what each dish needs, so adding a dish again replaces its part instead of doubling it. */
export interface ToBuy { id: string; from: { recipeId: string; amounts: { qty: number; unit: Unit }[] }[]; done: boolean; /** For something the app has no entry for, such as paper towels: the words that were typed. */ name?: string }
/** Stands in for the dish of what someone added themself. */
export const BY_HAND = '';

/** Adds what a dish still needs. Something ticked off that is needed again is no longer ticked. */
export function addToList(list: ToBuy[], recipeId: string, need: Amount[]): ToBuy[] {
  const byId = new Map<string, { qty: number; unit: Unit }[]>();
  for (const a of need) byId.set(a.id, [...(byId.get(a.id) ?? []), { qty: a.qty, unit: a.unit }]);
  // What this dish asked for before no longer counts, for example after changing the servings.
  const rest = list.map((x) => ({ ...x, from: x.from.filter((f) => f.recipeId !== recipeId) })).filter((x) => x.from.length || byId.has(x.id));
  const out = rest.map((x) => { const amounts = byId.get(x.id); byId.delete(x.id); return amounts ? { ...x, done: false, from: [...x.from, { recipeId, amounts }] } : x; });
  return [...out, ...[...byId].map(([id, amounts]) => ({ id, done: false, from: [{ recipeId, amounts }] }))];
}

/** What someone typed to buy: "2 onions, milk, 200 g feta". Anything goes, also what isn't food. */
export function readToBuy(text: string, known: Ingredient[]): { id: string; name?: string; amounts: { qty: number; unit: Unit }[] }[] {
  // The comma in "1,5 kg" has no space after it.
  return text.split(/[\n;،]|,\s+|,$/).flatMap(splitPair).flatMap((l) => splitAmounts(l, known)).flatMap((line) => {
    const p = parseLine(line);
    if (!p) return [];
    const found = (p.unit === 'can' ? matchIngredient(known, `canned ${p.name}`) : undefined) ?? matchIngredient(known, p.name);
    const amounts = p.qty ? [{ qty: p.qty, unit: p.unit }] : [];
    return [found ? { id: found.id, amounts } : { id: `item_${singular(normalize(p.name)).replace(/\s+/g, '_')}`, name: p.name.charAt(0).toUpperCase() + p.name.slice(1), amounts }];
  });
}

/** Adds to what is on the list already. Something ticked off that is needed again starts over. */
export function addByHand(list: ToBuy[], items: ReturnType<typeof readToBuy>): ToBuy[] {
  let out = list;
  for (const { id, name, amounts } of items) {
    const old = out.find((x) => x.id === id);
    if (!old) { out = [...out, { id, ...(name ? { name } : {}), done: false, from: [{ recipeId: BY_HAND, amounts }] }]; continue; }
    const mine = old.done ? [] : old.from.filter((f) => f.recipeId === BY_HAND).flatMap((f) => f.amounts);
    out = out.map((x) => (x === old ? { ...x, done: false, from: [...(old.done ? [] : x.from.filter((f) => f.recipeId !== BY_HAND)), { recipeId: BY_HAND, amounts: [...mine, ...amounts] }] } : x));
  }
  return out;
}

/** Foods that fit what is being typed. Names that start with it come first. An amount in front doesn't matter: "2 oni". */
export function suggestFoods(text: string, foods: Ingredient[], most = 6): Ingredient[] {
  const q = normalize((text.split(/[\n,;،]/).at(-1) ?? '').replace(/^\s*[\d\s/.,¼½¾⅓⅔⅛]+(?:(?:kg|g|ml|cl|l|cups?|tbsp|tsp|oz|lbs?|cans?|cloves?)\s+)?/i, ''));
  if (q.length < 2) return [];
  const rank = (i: Ingredient) => { const names = [i.name, i.one, i.many, ...(i.aliases ?? [])].map(normalize); return names.some((n) => n.startsWith(q)) ? 0 : names.some((n) => n.split(' ').some((w) => w.startsWith(q))) ? 1 : 2; };
  return foods.map((i) => [rank(i), i] as const).filter(([r]) => r < 2).sort(([a], [b]) => a - b).slice(0, most).map(([, i]) => i);
}

/** What is left to buy, the way a shop is laid out. Things the app doesn't know come last, under null. */
export function byAisle(list: ToBuy[], engine: Engine, order: Category[]): { aisle: Category | null; items: ToBuy[] }[] {
  const of = (x: ToBuy) => (x.name ? null : engine.ingredient(x.id).category);
  return [...order, null].map((aisle) => ({ aisle, items: list.filter((x) => of(x) === aisle) })).filter((g) => g.items.length);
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
  const all = totalOf(x).map(buyable);
  if (x.name) return all.length ? `${all.map(formatAmount).join(' and ')} ${x.name.toLowerCase()}` : x.name;
  const i = engine.ingredient(x.id);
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
