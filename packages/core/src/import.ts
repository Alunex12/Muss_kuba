import type { Category, Cuisine, Ingredient, Job, Recipe, RecipeLine, Role, Trait, Unit } from './types.ts';
import type { Engine } from './engine.ts';

/** What is known about an ingredient beyond its name. Filled in when Claude reads a recipe. */
export interface Fact { id?: string; category?: Category; traits?: Trait[]; job?: Job; role?: Role }

/** The form behind "Add a recipe". Ingredients and steps are plain text, one per line, so anything can be fixed by typing. */
export interface Draft {
  title: string;
  minutes: string;
  servings: string;
  cuisine: Cuisine;
  ingredients: string;
  steps: string;
  source: string;
  facts: Record<string, Fact>;
  /** Worked out from a picture of the food, not read from a written recipe. */
  estimated?: boolean;
}

export const emptyDraft: Draft = { title: '', minutes: '', servings: '2', cuisine: 'Other', ingredients: '', steps: '', source: '', facts: {} };

export interface OwnRecipe { recipe: Recipe; ingredients: Ingredient[]; draft: Draft; synced?: boolean }

export const normalize = (t: string): string =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

const FRACTION: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

/** Everything is stored in the app's own units. Volumes of a cup or more become millilitres. */
const UNITS: [RegExp, Unit, number][] = [
  [/^(kilograms?|kilos?|kg)\b/, 'g', 1000], [/^(grams?|grammes?|gr|g)\b/, 'g', 1], [/^(ounces?|oz)\b/, 'g', 28.35], [/^(pounds?|lbs?)\b/, 'g', 453.6],
  [/^(millilit(?:er|re)s?|ml)\b/, 'ml', 1], [/^(centilitres?|cl)\b/, 'ml', 10], [/^(decilitres?|dl)\b/, 'ml', 100], [/^(lit(?:er|re)s?|l)\b/, 'ml', 1000], [/^(cups?|tasses?)\b/, 'ml', 240],
  [/^(tablespoons?|tbsps?|tbs|cuilleres? a soupe|c\. ?a ?s\.?|cas\b)/, 'tbsp', 1], [/^(teaspoons?|tsps?|cuilleres? a cafe|c\. ?a ?c\.?|cac\b)/, 'tsp', 1],
  [/^(pinch(?:es)?|pincees?)\b/, 'tsp', 0.25], [/^(cloves?|gousses?)\b/, 'clove', 1], [/^(cans?|tins?|boites?)\b/, 'can', 1],
  [/^(handfuls?|poignees?|bunch(?:es)?|bouquets?)\b/, 'handful', 1], [/^(slices?|tranches?)\b/, 'slice', 1], [/^(pieces?|pcs?)\b/, 'pcs', 1],
];

export interface ParsedLine { qty: number; unit: Unit; name: string }

/** "1 1/2 cups flour, sifted" -> 360 ml of flour. No amount means "to taste" and gives 0. */
export function parseLine(raw: string): ParsedLine | null {
  let t = raw.replace(/^[\s\-–—•*·▢☐]+/, '').replace(/\([^)]*\)/g, ' ').replace(/[{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
  let qty = 0;
  const num = /^(?:(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:[.,]\d+)?)\s*([¼½¾⅓⅔⅛])?|([¼½¾⅓⅔⅛]))/.exec(t);
  if (num) {
    const [all, w, a, b, c, d, n, f, lone] = num;
    qty = w ? +w + +a! / +b! : c ? +c / +d! : lone ? FRACTION[lone]! : +n!.replace(',', '.') + (f ? FRACTION[f]! : 0);
    // For a range like "2-3", shop for the larger number.
    t = t.slice(all.length).trim();
    const range = /^(?:-|–|to|a|à)\s*(\d+(?:[.,]\d+)?)(?=\s|[a-z])/i.exec(t);
    if (range) { qty = +range[1]!.replace(',', '.'); t = t.slice(range[0].length).trim(); }
  }
  let unit: Unit = 'pcs';
  if (qty) {
    // Accents only ever drop in place here, so positions in the plain copy match the original.
    const plain = [...t].map((ch) => ch.normalize('NFD')[0]!).join('').toLowerCase();
    for (const [re, u, k] of UNITS) {
      const m = re.exec(plain);
      if (m && t.length > m[0].length) { unit = u; qty *= k; t = t.slice(m[0].length).trim(); break; }
    }
  }
  t = t.replace(/^(?:of|de|du|des)\s+|^d['’]/i, '').split(/,|;| - /)[0]!.replace(/\b(to taste|as needed|optional|au goût)\b/gi, '').replace(/[.:]+$/, '').replace(/\s+/g, ' ').trim();
  const clove = /^(.*\S)\s+cloves?$/i.exec(t);
  if (clove && unit === 'pcs' && qty) { unit = 'clove'; t = clove[1]!; }
  return /\p{L}{2}/u.test(t) ? { qty: Number.isFinite(qty) ? qty : 0, unit, name: t.slice(0, 60) } : null;
}

/** Words that don't change what an ingredient is. Anything else might ("almond milk", "peanut oil"), so it isn't matched. */
const HARMLESS = new Set(('fresh freshly large small medium big ripe red yellow green orange boneless skinless breast breasts thigh thighs fillet fillets leaves leaf ' +
  'chopped diced sliced minced grated crushed peeled dried ground extra virgin plain natural greek unsalted salted whole raw organic baby basmati jasmine long-grain firm hot cold warm ' +
  'free-range finely roughly sprigs sprig all-purpose granulated white').split(' '));
/** Aliases that are fine for searching but too vague to identify an ingredient. */
const VAGUE = new Set(['cheese', 'herbs', 'broth', 'bouillon', 'breast', 'thigh', 'poultry']);

const namesOf = (i: Ingredient) => [i.name, i.one, i.many, ...(i.aliases ?? [])].map(normalize).filter((n) => !VAGUE.has(n));
const singular = (w: string) => w.replace(/oes$/, 'o').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

export function matchIngredient(all: Ingredient[], name: string): Ingredient | undefined {
  const n = normalize(name);
  const exact = all.find((i) => namesOf(i).some((x) => x === n || singular(x) === singular(n)));
  if (exact) return exact;
  const core = n.split(' ').filter((w) => !HARMLESS.has(w)).join(' ');
  return core && core !== n ? all.find((i) => namesOf(i).some((x) => singular(x) === singular(core))) : undefined;
}

const HINTS: [RegExp, Trait[]][] = [
  [/\b(bacon|ham|pork|prosciutto|pancetta|lardons?|lard|chorizo|salami|pepperoni|guanciale|porc|jambon)\b/, ['meat', 'pork']],
  [/\b(wine|beer|rum|vodka|brandy|cognac|sake|mirin|whiske?y|bourbon|liqueur|sherry|vin|biere|rhum)\b(?! vinegar)/, ['alcohol']],
  [/\b(lamb|turkey|duck|veal|beef|chicken|sausages?|merguez|gelatine?|agneau|dinde|canard|veau|boeuf|poulet|saucisses?)\b/, ['meat']],
  [/\b(fish|cod|anchov(y|ies)|sardines?|mackerel|trout|haddock|tuna|salmon|poisson|cabillaud|thon|saumon)\b/, ['fish']],
  [/\b(crab|lobster|mussels?|clams?|oysters?|scallops?|squid|prawns?|shrimps?|crevettes?|moules?)\b/, ['shellfish']],
  [/(?<!(coconut|almond|oat|soy|rice|cashew|peanut|cocoa) )\b(cheese|mozzarella|ricotta|mascarpone|gruyere|halloumi|creme|fromage|milk|butter|cream|yogh?urt|ghee)\b/, ['dairy']],
  [/\b(almonds?|walnuts?|cashews?|pistachios?|hazelnuts?|pecans?|peanuts?|noix|amandes?|noisettes?|praline|nutella)\b/, ['nuts']],
  [/\b(wheat|couscous|bulgur|semolina|barley|rye|pita|bun|buns|baguette|breadcrumbs|panko|spaghetti|macaroni|lasagn[ae]|semoule|farine|flour)\b/, ['gluten']],
  [/\b(tofu|soya?|miso|edamame|tempeh)\b/, ['soy']],
  [/\b(eggs?|mayonnaise|oeufs?)\b/, ['egg']],
];
const hintedTraits = (name: string) => HINTS.flatMap(([re, traits]) => (re.test(normalize(name)) ? traits : []));

export interface DraftLine extends ParsedLine { ingredient: Ingredient; isNew: boolean; fact?: Fact }

const slug = (name: string) => `my_${normalize(name).replace(/[^a-z0-9]+/g, '_').slice(0, 40)}`;

/** Reads the ingredient box, matching each line to the catalog or describing a new ingredient. */
export function draftLines(draft: Draft, engine: Engine): DraftLine[] {
  const all = engine.catalog.ingredients;
  const out: DraftLine[] = [];
  for (const raw of draft.ingredients.split('\n')) {
    const p = parseLine(raw);
    if (!p) continue;
    const fact = draft.facts[normalize(p.name)];
    const found = matchIngredient(all, p.name) ?? (fact?.id ? all.find((i) => i.id === fact.id) : undefined);
    const traits = [...new Set([...(found?.traits ?? []), ...(fact?.traits ?? []), ...(found && !found.custom ? [] : hintedTraits(p.name))])];
    const ingredient: Ingredient = found && !found.custom ? found : {
      ...(found ?? {
        id: slug(p.name), name: p.name[0]!.toUpperCase() + p.name.slice(1), one: p.name.toLowerCase(), many: p.name.toLowerCase(),
        category: fact?.category ?? (traits.some((t) => ['meat', 'fish', 'shellfish'].includes(t)) ? 'protein' : traits.includes('dairy') ? 'dairy' : 'cupboard'),
      }),
      traits, custom: true, checked: !!found?.checked || !!fact?.traits,
    };
    const same = out.find((l) => l.ingredient.id === ingredient.id && l.unit === p.unit);
    if (same) { same.qty += p.qty; continue; }
    // One line per ingredient: a second line in another unit ("and more to serve") would be ambiguous to swap.
    if (out.some((l) => l.ingredient.id === ingredient.id)) continue;
    out.push({ ...p, ingredient, isNew: !found, ...(fact ? { fact } : {}) });
  }
  return out;
}

const common = <T,>(list: T[]): T | undefined =>
  [...new Set(list)].sort((a, b) => list.filter((x) => x === b).length - list.filter((x) => x === a).length)[0];

const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "simmer for 1 hour 20 minutes" -> 80. For "8 to 10 minutes" the timer rings at 8, so there is time to check. */
export function minutesIn(text: string): number | undefined {
  const h = /(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|heures?|h)\b/i.exec(text);
  const m = /(\d+)(?:\s*(?:-|–|to|or|à)\s*\d+)?\s*(?:minutes?|mins?)\b/i.exec(text);
  const total = (h ? +h[1]!.replace(',', '.') * 60 : 0) + (m ? +m[1]! : 0);
  return total >= 1 && total <= 1440 ? Math.round(total) : undefined;
}

/** Ties ingredient names in the steps to the ingredients, so amounts show beside a step and swaps change its words. */
function linkSteps(steps: string[], lines: DraftLine[]) {
  const names = lines.flatMap((l) => {
    const i = l.ingredient;
    return [l.name, i.name, i.one, i.many, ...(i.aliases ?? []).filter((a) => !VAGUE.has(a))].map((n) => [n.toLowerCase(), i.id] as const);
  }).filter(([n]) => n.length > 2).sort((a, b) => b[0].length - a[0].length);
  const idOf = new Map([...names].reverse());
  const re = names.length ? new RegExp(`(?<!\\p{L})(${names.map(([n]) => escapeRe(n)).join('|')})(?!\\p{L})`, 'giu') : null;
  const seen = new Set<string>();
  return steps.map((text) => {
    const linked = re ? text.replace(re, (w) => {
      const id = idOf.get(w.toLowerCase())!;
      const first = !seen.has(id);
      seen.add(id);
      return `{${id}${first ? '+' : ''}=${w}}`;
    }) : text;
    const timer = minutesIn(text);
    return { text: linked, ...(timer ? { timer } : {}) };
  });
}

export const stepLines = (text: string): string[] =>
  text.split('\n').map((s) => s.replace(/[{}[\]|]/g, '').replace(/^\s*(?:(?:step|étape)\s*)?\d+\s*[.):-]\s*|^[\s\-–•*]+/i, '').trim()).filter((s) => /\p{L}/u.test(s));

export function draftProblem(draft: Draft, engine: Engine): string | null {
  if (!draft.title.trim()) return 'Give the recipe a name.';
  if (!draftLines(draft, engine).length) return 'Add at least one ingredient, one per line.';
  if (!stepLines(draft.steps).length) return 'Add at least one step, one per line.';
  return null;
}

const PLATES = ['#E9BE5B', '#D9402B', '#EBD9B0', '#8FB573', '#E58A2B', '#C98A45', '#F4EBD3'];
const whole = (t: string, fallback: number, max: number) => {
  const n = Math.round(Number(t.replace(',', '.')));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback;
};

export function buildRecipe(draft: Draft, engine: Engine, id: string): OwnRecipe {
  const lines = draftLines(draft, engine);
  const ours = engine.catalog.recipes.filter((r) => !r.custom).flatMap((r) => r.lines);
  const recipeLines = lines.map((l): RecipeLine => {
    const usual = ours.filter((x) => x.id === l.ingredient.id);
    return {
      id: l.ingredient.id, qty: l.qty, unit: l.unit,
      role: l.fact?.role ?? common(usual.map((x) => x.role)) ?? 'core',
      job: l.fact?.job ?? common(usual.map((x) => x.job)) ?? 'main',
    };
  });
  if (!recipeLines.some((l) => l.role === 'core')) recipeLines[0]!.role = 'core';
  const steps = linkSteps(stepLines(draft.steps), lines);
  const timed = steps.reduce((n, s) => n + (s.timer ?? 0), 0);
  return {
    recipe: {
      id, custom: true, title: draft.title.trim().slice(0, 100), blurb: '', cuisine: draft.cuisine,
      minutes: whole(draft.minutes, Math.max(timed, 5), 1440), servings: whole(draft.servings, 2, 12),
      base: PLATES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % PLATES.length]!,
      lines: recipeLines, steps, ...(/^https?:\/\/\S+$/i.test(draft.source.trim()) ? { source: draft.source.trim() } : {}),
      ...(draft.estimated ? { estimated: true } : {}),
    },
    ingredients: lines.map((l) => l.ingredient).filter((i) => i.custom),
    draft,
  };
}

/** Sorts pasted text into the form without any help: headings if there are some, otherwise amounts mean ingredients. */
export function draftFromText(text: string): Draft {
  const rows = text.split('\n').map((r) => r.trim()).filter(Boolean);
  const isIng = (r: string) => /^(ingredients?|ingrédients?)\b.{0,20}$/i.test(r);
  const isStep = (r: string) => /^(method|steps?|directions?|instructions?|preparation|préparation|étapes?|how to make.*)\s*:?$/i.test(r);
  const out = { title: '', ing: [] as string[], steps: [] as string[] };
  let part: 'none' | 'ing' | 'steps' = 'none';
  const headed = rows.some(isIng) || rows.some(isStep);
  for (const r of rows) {
    if (isIng(r)) { part = 'ing'; continue; }
    if (isStep(r)) { part = 'steps'; continue; }
    if (part === 'none' && !out.title && !/^\d/.test(r)) { out.title = r.replace(/^#+\s*/, '').slice(0, 100); continue; }
    if (headed) { if (part === 'ing') out.ing.push(r); else if (part === 'steps') out.steps.push(r); continue; }
    (/^[-•*\s]*(\d|[¼½¾⅓⅔⅛])/.test(r) && !/^\d+\s*[.)]\s/.test(r) && r.length < 70 ? out.ing : out.steps).push(r);
  }
  const serves = /(?:serves|servings?|makes|pour|portions?)\s*:?\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:servings|people|personnes|portions)/i.exec(text);
  const total = /(?:total|ready in|time)[^\n\d]{0,20}([^\n]{1,30})/i.exec(text);
  return {
    ...emptyDraft, title: out.title, ingredients: out.ing.join('\n'), steps: out.steps.join('\n'),
    servings: serves?.[1] ?? serves?.[2] ?? '2', minutes: String((total && minutesIn(total[1]!)) ?? ''),
  };
}
