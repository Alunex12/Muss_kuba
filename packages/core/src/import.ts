import type { Category, Cuisine, Ingredient, Job, Meal, Recipe, RecipeLine, RecipePart, Role, Trait, Unit, Video } from './types.ts';
import type { Engine } from './engine.ts';
import { solidAmount } from './nutrition.ts';
import { tidyVideo } from './video.ts';
import { addLines, cleanLine, isTool, pickName, isWater, sectionName, sectionsOf, sortIngredients, splitAmounts } from './lines.ts';
import { addAmounts, isCompound, isUnfinished, namesToTry, normalize, partOf, properName, shownName, singular, splitEach, splitPair, VAGUE, type Measure } from './names.ts';

/** What is known about an ingredient beyond its name. Filled in when a recipe was imported with that information. */
export interface Fact { id?: string; category?: Category; traits?: Trait[]; job?: Job; role?: Role }

/** The form behind "Add a recipe". Ingredients and steps are plain text, one per line, so anything can be fixed by typing. */
export interface Draft {
  title: string;
  minutes: string;
  servings: string;
  cuisine: Cuisine;
  meals?: Meal[];
  /** A line that ends in a colon, such as "Sauce:", starts a part. The same goes for the steps. */
  ingredients: string;
  steps: string;
  source: string;
  /** Plain water the recipe asks for, one line each: "2 cups water". */
  water?: string;
  video?: Video;
  facts: Record<string, Fact>;
  /** Worked out from a picture of the food, not read from a written recipe. */
  estimated?: boolean;
}

export const emptyDraft: Draft = { title: '', minutes: '', servings: '2', cuisine: 'Other', meals: [], ingredients: '', steps: '', source: '', facts: {} };

export interface OwnRecipe { recipe: Recipe; ingredients: Ingredient[]; draft: Draft; synced?: boolean }

const FRACTION: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

/** Everything is stored in the app's own units. Volumes of a cup or more become millilitres. */
const UNITS: [RegExp, Unit, number][] = [
  [/^(kilograms?|kilos?|kg)\b/, 'g', 1000], [/^(grams?|grammes?|gr|g)\b/, 'g', 1], [/^(ounces?|oz)\b/, 'g', 28.35], [/^(pounds?|lbs?)\b/, 'g', 453.6],
  [/^(millilit(?:er|re)s?|ml)\b/, 'ml', 1], [/^(centilitres?|cl)\b/, 'ml', 10], [/^(decilitres?|dl)\b/, 'ml', 100], [/^(lit(?:er|re)s?|l)\b/, 'ml', 1000], [/^(fluid ounces?|fl\.? ?oz)\b/, 'ml', 30], [/^(cups?|tasses?)\b/, 'ml', 240], [/^(pints?|pts?)\b/, 'ml', 473], [/^(quarts?|qts?)\b/, 'ml', 946], [/^(sticks?)\b(?= (?:of )?(?:\w+ )?butter)/, 'g', 113],
  [/^(tablespoons?|tbsps?|tbs|cuilleres? a soupe|c\. ?a ?s\.?|cas\b)/, 'tbsp', 1], [/^(teaspoons?|tsps?|cuilleres? a cafe|c\. ?a ?c\.?|cac\b)/, 'tsp', 1],
  [/^(pinch(?:es)?|pincees?)\b/, 'tsp', 0.25], [/^(cloves?|gousses?)\b/, 'clove', 1], [/^(cans?|tins?|boites?)\b/, 'can', 1],
  [/^(handfuls?|poignees?|bunch(?:es)?|bouquets?)\b/, 'handful', 1], [/^(slices?|tranches?)\b/, 'slice', 1], [/^(pieces?|pcs?)\b/, 'pcs', 1],
];

const FRACTIONS_AR: [RegExp, string][] = [[/نصف|نص/, '1/2'], [/ربع/, '1/4'], [/ثلاثة أرباع/, '3/4'], [/ثلثا|ثلثي/, '2/3'], [/ثلث/, '1/3']];
/** Units as Arabic recipes write them: in the singular, for two, and in the plural. */
const UNITS_AR: [one: string, two: string, many: string, unit: string][] = [
  ['ملعقة (?:كبيرة|أكل|طعام)', 'ملعقت(?:ان|ين) كبيرت(?:ان|ين)', 'ملاعق (?:كبيرة|أكل|طعام)', 'tbsp'], ['ملعقة (?:صغيرة|شاي)', 'ملعقت(?:ان|ين) صغيرت(?:ان|ين)', 'ملاعق (?:صغيرة|شاي)', 'tsp'],
  ['(?:كوب|كاسة|كأس)', '(?:كوبان|كوبين)', '[أا]كواب', 'cup'], ['(?:كيلوغرام|كيلوجرام|كيلو|كغ|كجم)', 'كيلوين', 'كيلوات', 'kg'], ['(?:غراما?|جراما?|غم|جم|غ)', 'غرامين', 'غرامات', 'g'], ['(?:مليلترا?|ملل|مل)', 'مليلترين', 'مليلترات', 'ml'], ['(?:لترا?|ليتر)', '(?:لترين|لتران)', 'لترات', 'l'],
  ['فص', '(?:فصين|فصان)', 'فصوص', 'clove'], ['علبة', '(?:علبتين|علبتان)', 'علب', 'can'], ['(?:شريحة|رغيف)', '(?:شريحتين|شريحتان)', 'شرائح', 'slice'], ['(?:حفنة|باقة|حزمة|ضمة)', '(?:حفنتين|حزمتين)', '(?:حفنات|حزم)', 'handful'], ['رشة', 'رشتين', 'رشات', 'pinch'], ['(?:حبة|رأس|عود)', '(?:حبتين|حبتان)', '(?:حبات|رؤوس|أعواد)', 'pcs'],
];
const unitsAr = UNITS_AR.map(([one, two, many, unit]) => ({ unit, two: new RegExp(`^${two}(?=\\s)`), any: new RegExp(`^(?:${one}|${many})(?=\\s|$)`) }));
/** ٣ is 3, and "نصف كوب حليب" is "1/2 cup حليب". Text without Arabic is given back as it is. */
export const digits = (t: string): string => t.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/،/g, ',').replace(/؛/g, ';');
function fromArabic(raw: string): string {
  if (!/\p{Script=Arabic}/u.test(raw)) return raw;
  let t = digits(raw).normalize('NFC').replace(/[\u064b-\u0652\u0640]/g, '').replace(/^[\s\-–—•*·▢☐]+/, '').trim();
  const number = /^\d+(?: \d)?(?:[/.,]\d+)?\s*/.exec(t)?.[0] ?? '';
  let qty = number.trim();
  t = t.slice(number.length);
  if (!qty) for (const [re, n] of FRACTIONS_AR) { const m = new RegExp(`^(?:${re.source})\\s+`).exec(t); if (m) { qty = n; t = t.slice(m[0].length); break; } }
  for (const { unit, two, any } of unitsAr) {
    const both = !qty ? two.exec(t) : null;
    const m = both ?? any.exec(t);
    if (!m) continue;
    t = t.slice(m[0].length).trim();
    // "كوب ونصف": one and a half.
    const half = /^و\s?(نصف|نص|ربع|ثلث)\s+/.exec(t);
    if (half) t = t.slice(half[0].length);
    const part = half ? ` ${half[1] === 'ربع' ? '1/4' : half[1] === 'ثلث' ? '1/3' : '1/2'}` : '';
    return `${qty || (both ? '2' : '1')}${part} ${unit} ${t.replace(/^من\s+/, '')}`;
  }
  if (!qty) {
    // "بيضتين" is two eggs, and "بصلة" is one onion.
    const two = /^(\p{L}{2,})ت(?:ين|ان)(?=\s|$)/u.exec(t);
    if (two) return `2 ${two[1]}ة${t.slice(two[0].length)}`;
    if (/^(?:بصلة|جزرة|بيضة|ليمونة|موزة|تفاحة|برتقالة|كوساية|خيارة|باذنجانة)(?=\s|$)/.test(t)) qty = '1';
  }
  return `${qty} ${t}`.trim();
}

export interface ParsedLine { qty: number; unit: Unit; name: string }

/** "1 1/2 cups flour, sifted" -> 360 ml of flour. No amount means "to taste" and gives 0. */
export function parseLine(line: string): ParsedLine | null {
  const raw = cleanLine(line);
  // "zest of 1 lemon" is a lemon's zest.
  let t = fromArabic(raw).replace(/^([\s\-–—•*·▢☐]*)(zest|juice)(?:\s+and\s+(?:zest|juice))?\s+of\s+(?:an?\s+)?((?:\d|[¼½¾])\S*\s+)?(\p{L}+)/iu, (_, lead: string, part: string, n: string | undefined, fruit: string) => `${lead}${n ?? '1 '}${fruit} ${part.toLowerCase()}`)
    .replace(/^[\s\-–—•*·▢☐]+/, '').replace(/\([^)]*\)/g, ' ').replace(/[{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
  // "1/2-cup sliced pepper" and "1-pound steak".
  t = t.replace(/^(\d+)\s*[x×]\s*\d+(?:[.,]\d+)?\s*-?(?:g|kg|ml|cl|l|oz)\b\.?\s*(?=\p{L})/iu, '$1 ').replace(/^([\d\s/.,¼½¾⅓⅔⅛]*[\d¼½¾⅓⅔⅛])-(?=(?:cups?|tbsps?|tsps?|tablespoons?|teaspoons?|pounds?|lbs?|ounces?|oz|g|ml|inch)\b)/i, '$1 ');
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

/** Names never change, and cleaning them on every keystroke made the form lag, so each is worked out once. */
const cleanNames = new WeakMap<Ingredient, string[]>();
const namesOf = (i: Ingredient): string[] => {
  let names = cleanNames.get(i);
  if (!names) cleanNames.set(i, names = [i.name, i.one, i.many, ...(i.aliases ?? [])].map(normalize).filter((n) => !VAGUE.has(n)));
  return names;
};

const indexes = new WeakMap<Ingredient[], Map<string, Ingredient>>();
const indexOf = (all: Ingredient[]) => {
  let index = indexes.get(all);
  if (!index) {
    index = new Map();
    for (const i of all) for (const n of namesOf(i)) if (!index.has(singular(n))) index.set(singular(n), i);
    indexes.set(all, index);
  }
  return index;
};

/** The catalog entry a written name stands for: "2 finely chopped red onions" and "oignon émincé" are both onions. */
export function matchIngredient(all: Ingredient[], name: string): Ingredient | undefined {
  const index = indexOf(all);
  for (const n of namesToTry(name)) { const found = index.get(n); if (found) return found; }
  return undefined;
}

const HINTS: [RegExp, Trait[]][] = [
  [/\b(bacon|ham|pork|prosciutto|pancetta|lardons?|lard|chorizo|salami|pepperoni|guanciale|porc|jambon)\b/, ['meat', 'pork']],
  [/\b(wine|beer|rum|vodka|brandy|cognac|sake|mirin|whiske?y|bourbon|liqueur|sherry|vin|biere|rhum|kirsch)\b(?! vinegar)/, ['alcohol']],
  [/\b(lamb|turkey|duck|veal|beef|chicken|sausages?|merguez|gelatine?|agneau|dinde|canard|veau|boeuf|poulet|saucisses?)\b/, ['meat']],
  [/\b(fish|cod|anchov(y|ies)|sardines?|mackerel|trout|haddock|tuna|salmon|poisson|cabillaud|thon|saumon|anchois|maquereaux?|truite|nuoc mam|surimi|worcestershire)\b/, ['fish']],
  [/\b(crabs?|crabes?|surimi|homards?|huitres?|palourdes?|calamars?|calmars?|langoustines?|saint jacques|st jacques|lobsters?|mussels?|clams?|oysters?|scallops?|squid|prawns?|shrimps?|crevettes?|moules?)\b/, ['shellfish']],
  [/(?<!(coconut|almond|oat|soy|rice|cashew|peanut|cocoa) )\b(cheese|mozzarella|ricotta|mascarpone|gruyere|halloumi|creme|fromage|milk|butter|cream|yogh?urt|ghee|paneer|whey|kefir|petit lait|yaourts?|frangipane|pesto)\b|\bbeurre\b(?! (?:de |d')(?:cacahuete|cacahouete|cacao|amande|arachide|noisette))|\blait\b(?! (?:de |d')(?:coco|soja|riz|amande|avoine|noisette))/, ['dairy']],
  [/\b(almonds?|walnuts?|cashews?|pistachios?|hazelnuts?|pecans?|peanuts?|noix(?! de (?:coco|muscade|saint|st))|amandes?|noisettes?|praline|nutella|cacahuetes?|cacahouetes?|arachides?|pistaches?|marzipan|massepain|frangipane|pesto)\b/, ['nuts']],
  [/\b(wheat|couscous|bulgur|semolina|barley|rye|pita|bun|buns|baguette|breadcrumbs|panko|spaghetti|macaroni|lasagn[ae]|semoule|farine|flour|chapelure|orge|seitan|gnocchis?|filo|phyllo|puff pastry|pate feuilletee|ble|seigle)\b/, ['gluten']],
  [/\b(tofu|soya?|miso|edamame|tempeh)\b/, ['soy']],
  [/\b(eggs?|mayo|mayonnaise|oeufs?|meringues?|aioli|frangipane)\b/, ['egg']],
  [/\b(sesame|tahini|tahina|tahin|zaa?tar|za'atar|hummus|houmous|halva)\b/, ['sesame']],
];
export const hintedTraits = (name: string): Trait[] => { const n = normalize(name); return [...new Set(HINTS.flatMap(([re, traits]) => (re.test(n) ? traits : [])))]; };

export interface DraftLine extends ParsedLine {
  ingredient: Ingredient;
  isNew: boolean;
  fact?: Fact;
  /** The written lines behind this one, when several were the same ingredient. */
  from?: string[];
  /** Added up from units that needed a rough conversion, such as grams and pieces. */
  approx?: boolean;
  /** Written lines whose amount couldn't be added to the rest. */
  left?: string[];
}

const CUT = /\b(?:shredded|chopped|sliced|diced|grated|cubed|halved|torn|crumbled|minced)\b/i;

/** Narrow columns break an ingredient over two lines: "4 cups shredded" / "green cabbage". Puts those back together. */
export function joinWrapped(rows: string[], known: Ingredient[]): string[] {
  const out: string[] = [];
  for (const raw of rows) {
    const last = out.at(-1);
    const r = raw.trim();
    const from = last !== undefined && /^\W*[\d¼½¾⅓⅔⅛]/.test(last) && !/[.:;,)]\s*$/.test(last) ? parseLine(last) : null;
    if (from?.qty && /^\p{L}/u.test(r) && !/[\d¼½¾⅓⅔⅛:]/.test(r) && r.split(/\s+/).length <= 4) {
      const low = !/^\p{Lu}/u.test(r) || (r === r.toUpperCase() && last === last!.toUpperCase());
      const next = r.replace(/[.,;]+$/, '');
      const whole = `${from.name} ${next}`;
      const food = !!matchIngredient(known, next);
      // Either the first line names no food yet, or both lines are one name: "apple cider" / "vinegar".
      if ((isUnfinished(from.name) && (low || food)) || (low && (isCompound(whole) || matchIngredient(known, whole)))) { out[out.length - 1] = `${last!.trim()} ${r}`; continue; }
    }
    out.push(raw);
  }
  return out;
}

const slug = (name: string) => `my_${singular(normalize(name)).replace(/[^a-z0-9]+/g, '_').slice(0, 40)}`;

/** Reads the ingredient box, matching each line to the catalog or describing a new ingredient. One line per ingredient comes out. */
export const draftLines = (draft: Draft, engine: Engine): DraftLine[] => readBox(draft, engine).lines;
/** The same ingredients by part, such as sauce and toppings. Empty when the recipe has no parts. */
export const draftParts = (draft: Draft, engine: Engine): RecipePart[] => readBox(draft, engine).parts;

function readBox(draft: Draft, engine: Engine): { lines: DraftLine[]; parts: RecipePart[] } {
  const all = engine.catalog.ingredients;
  const groups = new Map<string, { line: DraftLine; entries: { raw: string; amount: Measure; part: string; at: number; nth: number }[] }>();
  let nth = 0;
  const sections = sectionsOf(draft.ingredients);
  for (const [at, raw] of sections.flatMap((x, i) => joinWrapped(x.lines, all).flatMap(splitEach).flatMap(splitPair).flatMap((l) => splitAmounts(l, all)).map((l) => [i, l] as const))) {
    const read = parseLine(raw);
    if (!read || isWater(read.name) || isTool(raw)) continue;
    const p = { ...read, name: pickName(read.name, all) };
    const fact = draft.facts[normalize(p.name)];
    // "1 can tomatoes" are canned tomatoes, not fresh ones.
    const found = (p.unit === 'can' ? matchIngredient(all, `canned ${p.name}`) : undefined) ?? matchIngredient(all, p.name) ?? (fact?.id ? all.find((i) => i.id === fact.id) : undefined);
    const traits = [...new Set([...(found?.traits ?? []), ...(fact?.traits ?? []), ...(found && !found.custom ? [] : hintedTraits(p.name))])];
    const name = shownName(p.name);
    const ingredient: Ingredient = found && !found.custom ? found : {
      ...(found ?? {
        id: slug(properName(p.name)), name: name[0]!.toUpperCase() + name.slice(1), one: name, many: name,
        category: fact?.category ?? (traits.some((t) => ['meat', 'fish', 'shellfish'].includes(t)) ? 'protein' : traits.includes('dairy') ? 'dairy' : 'cupboard'),
      }),
      traits, custom: true, checked: !!found?.checked || !!fact?.traits,
    };
    const solid = p.unit === 'ml' && /\b(?:cups?|tasses?)\b|كوب|أكواب|اكواب/i.test(raw) ? solidAmount(ingredient.id, p.qty, CUT.test(raw)) : null;
    const amount: Measure = solid ?? { qty: p.qty, unit: p.unit };
    const entry = { raw: raw.trim(), amount, part: (found && partOf(p.name)?.part) || '', at, nth: nth++ };
    const group = groups.get(ingredient.id);
    if (group) group.entries.push(entry);
    else groups.set(ingredient.id, { line: { ...p, ...amount, ingredient, isNew: !found, ...(fact ? { fact } : {}) }, entries: [entry] });
  }

  const shown: RecipePart[] = sections.map((x) => ({ name: x.name, lines: [] }));
  const lines = [...groups.values()].map(({ line, entries }): DraftLine => {
    if (entries.length === 1) { shown[entries[0]!.at]!.lines.push({ id: line.ingredient.id }); return line; }
    const id = line.ingredient.id;
    const left: string[] = [];
    const sum = (list: typeof entries): Measure | null => list.reduce<Measure | null>((total, e) => {
      const next = total ? addAmounts(id, total, e.amount) : e.amount;
      if (!next) left.push(e.raw);
      return next ?? total;
    }, null);
    let total = sum(entries.filter((e) => !e.part));
    // One lemon gives both its zest and its juice, and one egg its yolk and its white. So parts overlap instead of adding up.
    let parts: Measure | null = null;
    for (const part of new Set(entries.map((e) => e.part).filter(Boolean))) {
      const need = sum(entries.filter((e) => e.part === part));
      if (!need) continue;
      if (!parts) { parts = need; continue; }
      const a: Measure | null = addAmounts(id, { qty: 1e-9, unit: 'pcs' }, parts);
      const b: Measure | null = addAmounts(id, { qty: 1e-9, unit: 'pcs' }, need);
      if (a && b && b.qty > a.qty) parts = b;
      else if (a && b && b.unit !== parts.unit) parts = a;
    }
    if (parts) {
      const both: Measure | null = total ? addAmounts(id, total, parts) : parts;
      if (both) total = both; else left.push(...entries.filter((e) => e.part).map((e) => e.raw));
    }
    const places = [...new Set(entries.map((e) => e.at))];
    for (const at of places) {
      // How much of the whole goes in this part, counted in the unit of the whole.
      const here = places.length > 1 && !left.length ? entries.filter((e) => e.at === at).reduce<Measure | null>((a, e) => a && addAmounts(id, a, e.amount), { qty: 1e-9, unit: total!.unit }) : null;
      shown[at]!.lines.push({ id, ...(here && here.unit === total!.unit && here.qty > 1e-6 && total!.qty ? { share: Math.min(1, here.qty / total!.qty) } : {}) });
    }
    return { ...line, qty: total!.qty, unit: total!.unit, from: entries.map((e) => e.raw), ...(total!.approx ? { approx: true } : {}), ...(left.length ? { left } : {}) };
  });
  // In the order they were written, also when an ingredient was named before in another part.
  const order = (at: number, id: string) => groups.get(id)!.entries.find((e) => e.at === at)!.nth;
  shown.forEach((x, at) => x.lines.sort((a, b) => order(at, a.id) - order(at, b.id)));
  const used = shown.filter((x) => x.lines.length);
  return { lines, parts: used.some((x) => x.name) ? used : [] };
}

const common = <T,>(list: T[]): T | undefined =>
  [...new Set(list)].sort((a, b) => list.filter((x) => x === b).length - list.filter((x) => x === a).length)[0];

const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "simmer for 1 hour 20 minutes" -> 80. For "8 to 10 minutes" the timer rings at 8, so there is time to check. */
export function minutesIn(text: string): number | undefined {
  const h = /(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|heures?|h)\b/i.exec(text);
  const m = /(\d+)(?:\s*(?:-|–|to|or|à)\s*\d+)?\s*(?:minutes?|mins?)\b/i.exec(text);
  const ar = /(\d+)?\s*(?:دقائق|دقيقة|دقيقه)/.exec(digits(text));
  const hour = /(\d+)?\s*(?:ساعة|ساعات)(?=\s|$|[.,،])/.exec(digits(text));
  if (ar?.[1] || hour) return Math.min(1440, (hour ? Number(hour[1] ?? 1) * 60 : 0) + Number(ar?.[1] ?? 0)) || undefined;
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

const stepLine = (s: string) => s.replace(/[{}[\]|]/g, '').replace(/^\s*(?:(?:step|étape)\s*)?\d+\s*[.):-]\s*|^[\s\-–•*]+/i, '').trim();
/** "Sauce:" in the steps. Without the colon it is the end of a sentence, or a step of one word. */
const stepPart = (s: string): string | null => (/[:：]\s*$/.test(s) ? sectionName(s) : null);
const isStepLine = (s: string) => /\p{L}/u.test(s) && !stepPart(s);
export const stepLines = (text: string): string[] => text.split('\n').map(stepLine).filter(isStepLine);
/** The part that starts at each step, if any. */
function stepParts(text: string): (string | undefined)[] {
  const out: (string | undefined)[] = [];
  let next: string | undefined;
  for (const s of text.split('\n').map(stepLine)) { const part = stepPart(s); if (part) next = part; else if (isStepLine(s)) { out.push(next); next = undefined; } }
  return out;
}

/** Repairs a recipe's text: one ingredient per line, tools left out, and water beside the list instead of in it. */
export function tidyDraft(draft: Draft, known: Ingredient[]): Draft {
  const { lines, water, tools } = sortIngredients(draft.ingredients.split('\n'), known);
  if (!water.length && !tools.length && lines.join('\n') === draft.ingredients.trimEnd()) return draft;
  const all = [...new Set([...(draft.water?.split('\n') ?? []), ...water])].filter(Boolean);
  return { ...draft, ingredients: lines.join('\n'), ...(all.length ? { water: all.join('\n') } : {}) };
}
/** How much water, added up where that is possible. */
const waterIn = (text = '') => text.split('\n').map((l) => parseLine(/water|eau|ماء/i.test(l) ? l : `${l} water`)).filter((p) => p !== null).filter((p) => p.qty > 0).reduce<Measure[]>((sum, { qty, unit }) => {
  const at = sum.findIndex((m) => addAmounts('water', m, { qty, unit }));
  return at < 0 ? [...sum, { qty, unit }] : sum.map((m, i) => (i === at ? addAmounts('water', m, { qty, unit })! : m));
}, []);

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

export function buildRecipe(raw: Draft, engine: Engine, id: string): OwnRecipe {
  const draft = tidyDraft(raw, engine.catalog.ingredients);
  const { lines, parts } = readBox(draft, engine);
  const water = waterIn(draft.water);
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
  const at = stepParts(draft.steps);
  const steps = linkSteps(stepLines(draft.steps), lines).map((s, i) => (at[i] ? { ...s, part: at[i] } : s));
  const video = tidyVideo(draft.video);
  const timed = steps.reduce((n, s) => n + (s.timer ?? 0), 0);
  return {
    recipe: {
      id, custom: true, title: draft.title.trim().slice(0, 100), blurb: '', cuisine: draft.cuisine, ...(draft.meals?.length ? { meals: draft.meals } : {}),
      minutes: whole(draft.minutes, Math.max(timed, 5), 1440), servings: whole(draft.servings, 2, 12),
      base: PLATES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % PLATES.length]!,
      lines: recipeLines, steps, ...(parts.length ? { parts } : {}), ...(water.length ? { water } : {}), ...(/^https?:\/\/\S+$/i.test(draft.source.trim()) ? { source: draft.source.trim() } : {}),
      ...(video ? { video } : {}), ...(draft.estimated ? { estimated: true } : {}),
    },
    ingredients: lines.map((l) => l.ingredient).filter((i) => i.custom),
    draft,
  };
}

/** In the steps these are actions or tools, or part of another food's name: "butter the tin", "rice vinegar". */
const NOT_FOOD: [RegExp, string][] = [
  [/\b(?:cream|butter|oil|flour|salt|pepper|water|beurrez?|farinez?|huilez?|salez?|poivrez?)\s+(?:the|a|an|your|both|it|them|le|la|les|un|une)\b/g, ' '],
  [/\b(?:rice|wine|cider|apple cider|balsamic|white|red)\s+(?=vinegar\b)/g, ''], [/\b(?:chicken|beef|vegetable|fish)\s+(?=(?:stock|broth)\b)/g, ''],
  [/\brice\s+(?:cooker|paper|noodles?|flour)\b|\b(?:garlic|onion|chili|mustard)\s+(?:powder|press)\b|\b(?:egg|salad|pasta|rice|bread|butter|lemon|potato|garlic)\s+(?:wash|spinner|water|machine|knife|squeezer|masher|size|sized|bowl|pan|pot|dish|tin)\b|\b(?:almond|oat|soy|rice|peanut|cocoa|apple|shea)\s+(?:milk|butter)\b/g, ' '],
];
/** Every catalog food the steps name, longest names first, so "cream cheese" isn't also cream. */
function foodsInSteps(steps: string, engine: Engine): { food: Ingredient; name: string }[] {
  let rest = normalize(steps);
  const names = engine.catalog.ingredients.flatMap((food) => namesOf(food).map((name) => ({ food, name }))).filter((x) => (x.name.length > 3 || x.food.custom) && !isWater(x.name) && !isTool(x.name)).sort((a, b) => b.name.length - a.name.length);
  // Two-word names are taken out before "rice" or "butter" is judged on its own.
  const found = new Map<string, { food: Ingredient; name: string }>();
  const take = (list: typeof names) => {
    for (const x of list) {
      if (!rest.includes(x.name)) continue;
      const re = new RegExp(`(?<!\\p{L})${escapeRe(x.name)}(?!\\p{L})`, 'gu');
      if (!re.test(rest)) continue;
      rest = rest.replace(re, ' | ');
      if (!found.has(x.food.id)) found.set(x.food.id, x);
    }
  };
  take(names.filter((x) => x.name.includes(' ')));
  for (const [re, to] of NOT_FOOD) rest = rest.replace(re, to);
  take(names.filter((x) => !x.name.includes(' ')));
  return [...found.values()];
}

/** Ingredients the steps name but the list lacks: usually a line the text reader missed. */
export function missingFromList(draft: Draft, engine: Engine, staples: string[] = []): Ingredient[] {
  if (!draft.steps.trim()) return [];
  const lines = draftLines(draft, engine);
  const have = new Set([...lines.map((l) => l.ingredient.id), ...staples]);
  const listed = normalize(lines.map((l) => l.name).join(' | '));
  const order = engine.catalog.ingredients;
  return foodsInSteps(draft.steps, engine).filter(({ food, name }) => !have.has(food.id) && !listed.includes(name)).map(({ food }) => food).sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

const AMOUNT = "((?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])\\s*(?:(?:kg|g|ml|cl|l|cups?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|lbs?|cloves?|cans?|slices?|handfuls?|pinch(?:es)?|gousses?|c\\. ?à ?[sc]\\.?)(?![\\p{L}])\\.?\\s*(?:of\\s+|de\\s+|d['’])?)?)";
/** Adds what the steps mention to the ingredients, with its amount when the step gives one: "Stir in 2 tbsp soy sauce." Lines to ignore, such as a comment, add nothing. */
export function fillFromSteps(draft: Draft, engine: Engine, staples: string[] = [], refused: string[] = [], ignore: string[] = []): { draft: Draft; added: { id: string; line: string }[] } {
  const steps = ignore.length ? draft.steps.split('\n').filter((l) => !ignore.includes(l.trim())).join('\n') : draft.steps;
  const added = missingFromList({ ...draft, steps }, engine, refused).flatMap((food) => {
    const names = namesOf(food).map(escapeRe).sort((a, b) => b.length - a.length).join('|');
    const m = new RegExp(`(?<![\\d\\p{L}/.,])${AMOUNT}(?:(?:large|small|medium|ripe|fresh|chopped|sliced|diced|minced|crushed|grated)\\s+){0,2}(${names})(?!\\p{L})`, 'iu').exec(steps.normalize('NFC'));
    // What is always at home is only listed when the steps say how much.
    if (!m && staples.includes(food.id)) return [];
    return { id: food.id, line: m ? `${m[1]!.replace(/\s*(?:\bof|\bde|\bd['’])\s*$/i, '').trim()} ${m[2]!.toLowerCase()}` : food.one };
  });
  return added.length ? { draft: { ...draft, ingredients: addLines(draft.ingredients, added.map((a) => a.line)) }, added } : { draft, added };
}
