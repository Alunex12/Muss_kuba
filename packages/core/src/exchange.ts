import type { Engine } from './engine.ts';
import { matchIngredient } from './import.ts';
import { totalOf, dishesOf, type ToBuy } from './shopping.ts';
import { isDay, type Soon } from './soon.ts';
import type { Unit } from './types.ts';

/**
 * What Muss Kuba and another app, such as Shongir ushur, can hand each other. Nothing is connected yet: this only fixes the format.
 * Names travel with every item, because the other app has its own ids. A later version may add fields, and unknown ones are ignored.
 */
export interface KitchenFile { format: 'musskuba-kitchen'; version: 1; items: { name: string; id?: string; /** "2026-12-31" */ useBy?: string }[] }
export interface ShoppingFile { format: 'musskuba-shopping'; version: 1; items: { id: string; name: string; amounts: { qty: number; unit: Unit }[]; for: string[] }[] }

/** Reads what is at home from another app. What can't be matched is given back by name, never guessed. Null when it isn't this format. */
export function readKitchen(data: unknown, engine: Engine): { pantry: string[]; soon: Soon; unknown: string[] } | null {
  const file = (data && typeof data === 'object' ? data : {}) as Partial<KitchenFile>;
  if (file.format !== 'musskuba-kitchen' || file.version !== 1 || !Array.isArray(file.items)) return null;
  const out = { pantry: [] as string[], soon: {} as Soon, unknown: [] as string[] };
  for (const x of file.items) {
    if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !x.name.trim()) continue;
    const found = engine.catalog.ingredients.find((i) => i.id === x.id) ?? matchIngredient(engine.catalog.ingredients, x.name);
    if (!found) { out.unknown.push(x.name.trim()); continue; }
    if (!out.pantry.includes(found.id)) out.pantry.push(found.id);
    // Two packs of milk: the one that ends first counts.
    if (isDay(x.useBy) && (!out.soon[found.id] || x.useBy < out.soon[found.id]!)) out.soon[found.id] = x.useBy;
  }
  return out;
}

/** What is left to buy, for another app. */
export const writeShopping = (list: ToBuy[], engine: Engine): ShoppingFile => ({
  format: 'musskuba-shopping', version: 1,
  items: list.filter((x) => !x.done).map((x) => ({ id: x.id, name: x.name ?? engine.ingredient(x.id).name, amounts: totalOf(x), for: dishesOf(x, engine) })),
});
