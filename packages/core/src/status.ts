import { joinWords, type Engine } from './engine.ts';
import type { ResolvedLine, ResolvedRecipe } from './types.ts';

export interface DishStatus { kind: 'blocked' | 'missing' | 'swapped' | 'ready'; text: string }

/** One line that answers "can I make this?". When a main ingredient is replaced, that comes first. */
export function dishStatus(r: ResolvedRecipe, engine: Engine): DishStatus {
  const many = (id: string) => engine.ingredient(id).many;
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const swap = (l: ResolvedLine) => `${joinWords(l.amounts.map((a) => many(a.id)))} instead of ${many(l.line.id)}`;
  if (r.blocked) return { kind: 'blocked', text: 'Doesn’t fit your preferences' };
  const main = r.lines.filter((l) => l.sub && l.amounts.length && l.line.role === 'core').map(swap);
  if (r.missing.length) {
    const needs = `Needs ${joinWords([...new Set(r.missing.flatMap((l) => l.amounts.map((a) => many(a.id))))])}`;
    return { kind: 'missing', text: main.length ? `${cap(main.join(', '))}. ${needs}.` : needs };
  }
  if (!r.swaps.length) return { kind: 'ready', text: 'You have everything' };
  const shown = main.length ? main : [swap(r.swaps[0]!)];
  const more = r.swaps.length - shown.length;
  return { kind: 'swapped', text: `${cap(shown.join(', '))}${more ? `, plus ${more} more ${more === 1 ? 'swap' : 'swaps'}` : ''}` };
}
