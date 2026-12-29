import type { Engine } from './engine.ts';
import { normalize, otherNames, singular } from './names.ts';
import type { Preferences, Recipe, ResolvedRecipe } from './types.ts';

const SMALL = new Set(['with', 'and', 'the', 'a', 'of', 'in', 'avec', 'et', 'de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux']);
const wordsOf = (t: string) => normalize(t).split(/[^\p{L}\d]+/u).filter(Boolean);

/**
 * Finds dishes by name, ingredient, cuisine or meal type, in English or French, however much is missing.
 * Diet and "Never use" still decide what may be shown. `hidden` counts the matches they rule out.
 */
export function searchRecipes(query: string, engine: Engine, pantry: string[], prefs: Preferences, /** Its name in another language. */ also: (r: Recipe) => string = () => ''): { found: ResolvedRecipe[]; hidden: number } {
  const words = wordsOf(query).filter((w, _, all) => all.length === 1 || !SMALL.has(w));
  if (!words.length) return { found: [], hidden: 0 };
  const names = new Map<string, string[]>();
  const foodWords = (id: string) => {
    let list = names.get(id);
    if (!list) { const i = engine.ingredient(id); names.set(id, list = [i.name, i.one, i.many, ...(i.aliases ?? []), ...otherNames([i.name, i.one, i.many])].flatMap(wordsOf)); }
    return list;
  };
  const hit = (list: string[], w: string) => list.some((x) => x.startsWith(w) || singular(x) === singular(w));
  /** Lower is better: in the name, then the cuisine or meal, then a main ingredient, then any ingredient. */
  const rank = (r: Recipe): number | null => {
    const title = [...wordsOf(r.title), ...wordsOf(also(r))];
    const kind = [...wordsOf(r.cuisine), ...(r.meals ?? []).flatMap(wordsOf)];
    const main = r.lines.filter((l) => l.role === 'core').flatMap((l) => foodWords(l.id));
    const rest = r.lines.filter((l) => l.role !== 'core').flatMap((l) => foodWords(l.id));
    let total = 0;
    for (const w of words) {
      const at = [title, kind, main, rest].findIndex((list) => hit(list, w));
      if (at < 0) return null;
      total += at;
    }
    return total;
  };
  const all = engine.catalog.recipes.flatMap((recipe) => { const at = rank(recipe); return at === null ? [] : [{ at, dish: engine.resolve(recipe, pantry, prefs, { servings: prefs.servings }) }]; });
  const found = all.filter((x) => !x.dish.blocked).sort((a, b) => a.at - b.at || a.dish.missing.length - b.dish.missing.length || a.dish.recipe.title.localeCompare(b.dish.recipe.title));
  return { found: found.map((x) => x.dish), hidden: all.length - found.length };
}
