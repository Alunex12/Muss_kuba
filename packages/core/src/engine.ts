import { tasksIn } from './tasks.ts';
import { vouched } from './allergens.ts';
import type {
  Amount, Catalog, Diet, Ingredient, Overrides, Preferences, Recipe, RecipeLine,
  ResolvedLine, ResolvedRecipe, ResolvedStep, Substitution, Suggestion, Trait, Unit, Use,
} from './types.ts';

export const dietExcludes: Record<Diet, Trait[]> = {
  vegetarian: ['meat', 'pork', 'fish', 'shellfish', 'rennet'],
  vegan: ['meat', 'pork', 'fish', 'shellfish', 'rennet', 'dairy', 'egg', 'honey'],
  halal: ['pork', 'alcohol'],
  'gluten-free': ['gluten'],
  'dairy-free': ['dairy'],
  'nut-free': ['nuts'],
  'shellfish-free': ['shellfish'],
  'sesame-free': ['sesame'],
};

export const defaultPreferences: Preferences = {
  diets: [], avoid: [], avoidGroups: [], cuisines: [], maxMinutes: null, servings: 2, staples: ['salt', 'pepper', 'oil'],
};

const ROLE_WEIGHT = { core: 3, support: 1, optional: 0.25 } as const;

/** Everything ruled out by the diet chips and by the groups under "Never use". */
export const excludedTraits = (prefs: Preferences): Set<Trait> => new Set([...prefs.diets.flatMap((d) => dietExcludes[d] ?? []), ...(prefs.avoidGroups ?? [])]);

/** Read-only lookups built once per catalog, so ranking stays cheap on a phone. */
export interface Engine {
  catalog: Catalog;
  ingredient(id: string): Ingredient;
  recipe(id: string): Recipe | undefined;
  resolve(recipe: Recipe, pantry: Iterable<string>, prefs: Preferences, opts?: { servings?: number; overrides?: Overrides }): ResolvedRecipe;
  suggest(pantry: string[], prefs: Preferences, opts?: { favorites?: string[]; limit?: number; recipes?: Recipe[] }): Suggestion[];
  steps(resolved: ResolvedRecipe): ResolvedStep[];
  allowed(id: string, prefs: Preferences): boolean;
  /** Ingredients in the dish that nobody has checked against what this person avoids. */
  unsure(resolved: ResolvedRecipe, prefs: Preferences): Ingredient[];
  /** Everything a pantry can stand in for, used to pre-filter recipes in the database. */
  reach(pantry: string[]): string[];
}

export function createEngine(catalog: Catalog): Engine {
  const byId = new Map(catalog.ingredients.map((i) => [i.id, i]));
  const recipeById = new Map(catalog.recipes.map((r) => [r.id, r]));
  const subsFor = new Map<string, Substitution[]>();
  for (const s of catalog.substitutions) {
    const list = subsFor.get(s.for) ?? [];
    list.push(s);
    subsFor.set(s.for, list);
  }
  for (const list of subsFor.values()) list.sort((a, b) => b.close - a.close);

  // Swap ratios are written for the units our own recipes use. An imported recipe may measure differently,
  // and then a rule that converts units would give a wrong amount.
  const usualUnits = new Map<string, Set<Unit>>();
  for (const r of catalog.recipes) if (!r.custom) for (const l of r.lines) {
    usualUnits.set(l.id, (usualUnits.get(l.id) ?? new Set()).add(l.unit));
  }

  const ingredient = (id: string): Ingredient => {
    const found = byId.get(id);
    if (!found) throw new Error(`Unknown ingredient: ${id}`);
    return found;
  };

  const isAllowed = (id: string, prefs: Preferences, excluded: Set<Trait>) =>
    !prefs.avoid.includes(id) && !ingredient(id).traits.some((t) => excluded.has(t));

  const allowed = (id: string, prefs: Preferences) => isAllowed(id, prefs, excludedTraits(prefs));

  const optionsFor = (line: RecipeLine, home: Set<string>, prefs: Preferences, excluded: Set<Trait>, custom = false) =>
    (subsFor.get(line.id) ?? [])
      .filter((s) => (!s.jobs || s.jobs.includes(line.job)) && s.use.every((p) => isAllowed(p.id, prefs, excluded)) &&
        (!custom || s.use.every((p) => !p.unit) || !!usualUnits.get(line.id)?.has(line.unit)))
      .map((sub) => ({ sub, inKitchen: sub.use.every((p) => home.has(p.id)) }))
      .sort((a, b) => Number(b.inKitchen) - Number(a.inKitchen) || b.sub.close - a.sub.close);

  const amountsOf = (line: RecipeLine, scale: number, sub?: Substitution): Amount[] =>
    sub
      ? sub.use.map((p) => ({ id: p.id, qty: line.qty * scale * p.ratio, unit: p.unit ?? line.unit }))
      : [{ id: line.id, qty: line.qty * scale, unit: line.unit }];

  const resolve: Engine['resolve'] = (recipe, pantry, prefs, { servings = recipe.servings, overrides = {} } = {}) => {
    const home = new Set([...pantry, ...prefs.staples]);
    const excluded = excludedTraits(prefs);
    const scale = servings / recipe.servings;
    let blocked = false;

    const lines = recipe.lines.map((line): ResolvedLine => {
      const options = optionsFor(line, home, prefs, excluded, recipe.custom);
      const ok = isAllowed(line.id, prefs, excluded);
      const pick = overrides[line.id];
      const chosen = pick && pick !== 'original' ? options.find((o) => o.sub.id === pick) : undefined;

      if (chosen) {
        return {
          line, options, sub: chosen.sub, reason: 'chosen', amounts: amountsOf(line, scale, chosen.sub),
          status: chosen.inKitchen ? 'swapped' : 'missing',
        };
      }
      if (ok && home.has(line.id)) return { line, options, status: 'have', amounts: amountsOf(line, scale) };
      if (ok && pick === 'original') return { line, options, status: 'missing', amounts: amountsOf(line, scale) };

      const reason = ok ? 'not-in-kitchen' as const : 'diet' as const;
      const best = options[0];
      if (best?.inKitchen) {
        return { line, options, sub: best.sub, reason, status: 'swapped', amounts: amountsOf(line, scale, best.sub) };
      }
      if (line.role === 'optional') return { line, options, status: 'left-out', reason, amounts: [] };
      if (ok) return { line, options, status: 'missing', reason, amounts: amountsOf(line, scale) };
      // The original is ruled out by diet: ask for the best allowed alternative instead.
      if (best) return { line, options, sub: best.sub, reason, status: 'missing', amounts: amountsOf(line, scale, best.sub) };
      blocked = true;
      return { line, options, status: 'missing', reason, amounts: [] };
    });

    return {
      recipe, servings, lines, blocked,
      missing: lines.filter((l) => l.status === 'missing'),
      swaps: lines.filter((l) => l.status === 'swapped'),
    };
  };

  const suggest: Engine['suggest'] = (pantry, prefs, { favorites = [], limit = 30, recipes = catalog.recipes } = {}) => {
    if (pantry.length === 0) return [];
    const staples = new Set(prefs.staples);
    const picked = pantry.filter((id) => !staples.has(id));
    const out: Suggestion[] = [];

    for (const recipe of recipes) {
      if (prefs.maxMinutes !== null && recipe.minutes > prefs.maxMinutes) continue;
      const r = resolve(recipe, pantry, prefs, { servings: prefs.servings });
      if (r.blocked) continue;

      let got = 0;
      let total = 0;
      let coreHit = false;
      const used = new Set<string>();
      for (const l of r.lines) {
        const w = ROLE_WEIGHT[l.line.role];
        total += w;
        if (l.status === 'have') got += w;
        else if (l.status === 'swapped') got += w * (l.sub?.close ?? 0) * 0.9;
        if (l.status === 'have' || l.status === 'swapped') {
          l.amounts.forEach((a) => used.add(a.id));
          if (l.line.role === 'core' && l.amounts.some((a) => !staples.has(a.id))) coreHit = true;
        }
      }
      if (!coreHit) continue;

      const usesPicked = picked.length ? picked.filter((id) => used.has(id)).length / picked.length : 0;
      const score = got / total
        - r.missing.length * 0.12
        + usesPicked * 0.15
        + (prefs.cuisines.includes(recipe.cuisine) ? 0.12 : 0)
        + (favorites.includes(recipe.id) || recipe.custom ? 0.05 : 0);
      out.push({ ...r, score });
    }
    // What can be cooked right now always comes first.
    return out
      .sort((a, b) => Number(a.missing.length > 0) - Number(b.missing.length > 0) || b.score - a.score || a.recipe.minutes - b.recipe.minutes)
      .slice(0, limit);
  };

  const nameOf = (a: Amount) => {
    const i = ingredient(a.id);
    return a.unit === 'pcs' && a.qty <= 1 ? i.one : i.many;
  };
  const phrase = (a: Amount) => {
    const qty = formatAmount(a);
    if (!qty) return nameOf(a);
    return a.unit === 'pcs' ? `${qty} ${nameOf(a)}` : `${qty} of ${a.unit === 'can' ? nameOf(a).replace(/^canned /, '') : nameOf(a)}`;
  };

  const steps: Engine['steps'] = (resolved) => {
    const lineFor = new Map(resolved.lines.map((l) => [l.line.id, l]));
    const noted = new Set<string>();
    /** "The rest of the salt": this step takes a part, so the full amount would be wrong. */
    const SHARE = /\b(the rest|half|most|a little(?: more)?|some|a third|a quarter|the remaining)(?: of)?(?: the)? $/i;
    const mentions = (text: string) => [...text.matchAll(/\{(\w+)(\*!|\*|\+)?(?:=[^}]*)?\}/g)].map((m) => ({ id: m[1]!, amount: !!m[2], share: SHARE.exec(text.slice(0, m.index))?.[1]?.toLowerCase() }));
    const shared = new Set(resolved.recipe.steps.flatMap((s) => mentions(s.text).filter((m) => m.share).map((m) => m.id)));
    const told = new Set<string>();

    return resolved.recipe.steps.map((step, at): ResolvedStep => {
      const notes: string[] = [];
      const visible = step.text.replace(/\[(\w+)\|([^\]]*)\]/g, (_, id: string, inner: string) =>
        lineFor.get(id)?.amounts.length ? inner : '');

      const text = visible.replace(/\{(\w+)(\*!|\*|\+|\.\w+)?(?:=([^}]*))?\}/g, (_, id: string, mod?: string, words?: string) => {
        const l = lineFor.get(id);
        const main = l?.amounts[0];
        if (!l || !main) return words ?? ingredient(id).many;
        if (l.sub && !noted.has(id)) { noted.add(id); notes.push(l.sub.note); }
        if (mod === '*!') return formatQty(main.qty);
        if (mod === '+' && !words) return l.amounts.map(nameOf).join(' and ');
        if (words) {
          if (!l.sub) return words;
          const swapped = l.amounts.map(nameOf).join(' and ');
          return /^\p{Lu}/u.test(words) ? swapped[0]!.toUpperCase() + swapped.slice(1) : swapped;
        }
        if (mod === '*') return l.amounts.map(phrase).join(' with ');
        const info = ingredient(main.id);
        if (mod === '.prep') return info.prep ?? 'chop into small pieces';
        if (mod === '.done') return info.done ?? 'cooked through';
        return joinWords(l.amounts.map(nameOf));
      }).replace(/\s+/g, ' ').trim();

      let minutes: number | undefined;
      if (typeof step.timer === 'number') minutes = step.timer;
      else if (step.timer) minutes = ingredient(lineFor.get(step.timer)?.amounts[0]?.id ?? step.timer).mins;

      // Every ingredient named here, once. The amount is given unless this step takes a share the text doesn't size.
      const uses: Use[] = [];
      for (const m of mentions(visible).sort((a, b) => Number(b.amount) - Number(a.amount))) {
        if (uses.some((u) => lineFor.get(m.id)?.amounts.some((a) => a.id === u.id))) continue;
        const known = m.amount || !shared.has(m.id) || !told.has(m.id);
        uses.push(...(lineFor.get(m.id)?.amounts ?? []).map((a) => ({ ...a, known, ...(m.share ? { share: m.share === 'the remaining' ? 'the rest' : m.share } : {}) })));
      }
      const order = mentions(visible).flatMap((m) => lineFor.get(m.id)?.amounts.map((a) => a.id) ?? []);
      uses.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      mentions(visible).forEach((m) => told.add(m.id));

      const tasks = at === 0 && !minutes ? tasksIn(text) : [];
      return { text, uses, notes, ...(minutes ? { minutes } : {}), ...(tasks.length ? { tasks } : {}) };
    });
  };

  const unsure: Engine['unsure'] = (resolved, prefs) => {
    const excluded = excludedTraits(prefs);
    if (!excluded.size && !prefs.avoid.length) return [];
    return [...new Set(resolved.lines.flatMap((l) => l.amounts.map((a) => ingredient(a.id))))].filter((i) => !vouched(i, excluded));
  };

  const reach: Engine['reach'] = (pantry) => {
    const home = new Set(pantry);
    const out = new Set(pantry);
    for (const s of catalog.substitutions) if (s.use.every((p) => home.has(p.id))) out.add(s.for);
    return [...out];
  };

  return { catalog, ingredient, recipe: (id) => recipeById.get(id), resolve, suggest, steps, allowed, unsure, reach };
}

export const joinWords = (parts: string[]): string =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

const FRACTIONS: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];

/** Rounds to an amount someone can actually measure. */
export function formatQty(qty: number, unit: Unit = 'pcs'): string {
  if (unit === 'g' || unit === 'ml') {
    const step = qty >= 100 ? 10 : qty >= 20 ? 5 : 1;
    return String(Math.max(1, Math.round(qty / step) * step));
  }
  const whole = Math.floor(qty + 0.1);
  const rest = qty - whole;
  if (rest < 0.13) return String(Math.max(whole, 0) || '¼');
  const [, mark] = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  if (rest > 0.88) return String(whole + 1);
  return whole ? `${whole}${mark}` : mark;
}

const UNIT_WORDS: Record<Unit, [one: string, many: string]> = {
  pcs: ['', ''], g: ['g', 'g'], ml: ['ml', 'ml'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'],
  clove: ['clove', 'cloves'], can: ['can', 'cans'], handful: ['handful', 'handfuls'], slice: ['slice', 'slices'],
};

/** Metric spoon and cup sizes, used to move small volumes into a readable unit. */
export function formatAmount({ qty, unit }: Pick<Amount, 'qty' | 'unit'>): string {
  if (!qty) return ''; // "to taste"
  let q = qty;
  let u = unit;
  if (u === 'tbsp' && q < 0.5) { q *= 3; u = 'tsp'; }
  else if (u === 'tsp' && q >= 3) { q /= 3; u = 'tbsp'; }
  else if (u === 'ml' && q < 5) { q /= 5; u = 'tsp'; }
  if (u === 'ml' && q >= 1000) return `${formatQty(q / 1000)} l`;
  const word = UNIT_WORDS[u][q > 1 && formatQty(q, u) !== '1' ? 1 : 0];
  return word ? `${formatQty(q, u)} ${word}` : formatQty(q, u);
}
