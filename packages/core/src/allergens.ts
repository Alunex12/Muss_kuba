import { hintedTraits, matchIngredient } from './import.ts';
import { joinWords } from './engine.ts';
import { near, normalize, otherNames, singular } from './names.ts';
import type { Ingredient, Preferences, ResolvedRecipe, Trait } from './types.ts';

/** Allergens people avoid as a whole. Preferences, swaps, warnings and the helper all read this list. */
export interface AllergenGroup {
  id: Trait;
  name: string;
  /** Words for the group itself. */
  names: string[];
  /** Words for foods in it, including ones the app has no ingredient for. Only used to find the group while typing. */
  also: string[];
}

export const allergenGroups: AllergenGroup[] = [
  { id: 'fish', name: 'Fish', names: ['fish', 'poisson', 'seafood'], also: ['salmon', 'saumon', 'tuna', 'thon', 'cod', 'cabillaud', 'anchovy', 'anchois', 'sardine'] },
  { id: 'nuts', name: 'Nuts', names: ['nut', 'tree nut', 'noix', 'fruits a coque', 'fruit a coque'], also: ['peanut', 'arachide', 'cacahuete', 'cacahouete', 'almond', 'amande', 'hazelnut', 'noisette', 'cashew', 'pistachio', 'pistache', 'pecan', 'walnut'] },
  { id: 'shellfish', name: 'Shellfish', names: ['shellfish', 'crustacean', 'crustace', 'mollusc', 'mollusk', 'mollusque', 'fruits de mer', 'fruit de mer', 'coquillage', 'seafood'], also: ['crab', 'crabe', 'lobster', 'homard', 'shrimp', 'prawn', 'crevette', 'mussel', 'moule', 'oyster', 'huitre', 'clam', 'squid', 'calamar', 'scallop'] },
  { id: 'dairy', name: 'Dairy', names: ['dairy', 'dairy product', 'lactose', 'laitier', 'laitage', 'produit laitier', 'produits laitier'], also: ['milk', 'lait', 'cheese', 'fromage', 'cream', 'creme', 'butter', 'beurre', 'yogurt', 'yoghurt', 'yaourt'] },
  { id: 'egg', name: 'Egg', names: ['egg', 'oeuf'], also: ['mayonnaise'] },
  { id: 'gluten', name: 'Gluten', names: ['gluten'], also: ['wheat', 'ble', 'flour', 'farine', 'bread', 'pain', 'barley', 'orge', 'rye', 'seigle'] },
  { id: 'soy', name: 'Soy', names: ['soy', 'soya', 'soja', 'soybean'], also: ['tofu', 'miso', 'edamame'] },
  { id: 'sesame', name: 'Sesame', names: ['sesame'], also: ['tahini', 'tahina', 'tahin'] },
];
const GROUP_IDS = new Set<Trait>(allergenGroups.map((g) => g.id));
export const groupName = (id: Trait): string => allergenGroups.find((g) => g.id === id)?.name ?? id;
const inGroups = (traits: Trait[]) => [...new Set(traits)].filter((t) => GROUP_IDS.has(t));
/** The allergen groups an ingredient belongs to. */
export const groupsOf = (i: Ingredient): Trait[] => inGroups(i.traits);

/** What someone wants left out. */
export interface Exclusion {
  /** How to say it: "fish", "nuts and eggs". */
  label: string;
  traits: Trait[];
  ids: string[];
  /** The foods that were named, when a whole group is left out because of them. */
  because?: string[];
}

/** Foods with several entries in the catalog that don't share a word. */
const FAMILY: Record<string, string[]> = { corn: ['sweetcorn', 'cornstarch', 'tortillas'], mais: ['sweetcorn', 'cornstarch', 'tortillas'], maize: ['sweetcorn', 'cornstarch', 'tortillas'], beef: ['beef', 'steak'], coco: ['coconut_milk'], 'noix de coco': ['coconut_milk'], coconut: ['coconut_milk'], boeuf: ['beef', 'steak'] };
const NOT_GROUPS: Record<string, [string, Trait[]]> = { pork: ['pork', ['pork']], porc: ['pork', ['pork']], alcohol: ['alcohol', ['alcohol']], alcool: ['alcohol', ['alcohol']] };

/** What a word stands for. Undefined when the app has no way to check it, and then nothing may be promised about it. */
export function exclusionFor(term: string, all: Ingredient[]): Exclusion | undefined {
  const t = singular(normalize(term));
  const groups = allergenGroups.filter((g) => g.names.some((n) => near(n, t)));
  if (groups.length) return { label: joinWords(groups.map((g) => (g.id === 'nuts' ? 'nuts' : g.id === 'egg' ? 'eggs' : g.id))), traits: groups.map((g) => g.id), ids: [] };
  if (NOT_GROUPS[t]) return { label: NOT_GROUPS[t][0], traits: NOT_GROUPS[t][1], ids: [] };
  const found = matchIngredient(all, term);
  const hints = hintedTraits(term);
  // Like Preferences, a food that belongs to a group takes the whole group with it unless someone says otherwise.
  const traits = [...new Set([...inGroups([...(found?.traits ?? []), ...hints]), ...hints.filter((x) => x === 'pork' || x === 'alcohol')])];
  if (traits.length) return { label: joinWords(traits.map((x) => (x === 'egg' ? 'eggs' : x))), traits, ids: found ? [found.id] : [], because: [found?.many ?? normalize(term)] };
  // "Tomatoes" also means canned ones, cherry tomatoes and tomato paste.
  const kin = found?.category === 'spices' ? [] : all.filter((i) => [i.name, i.one, i.many, ...(i.aliases ?? [])].some((n) => normalize(n).split(' ').map(singular).join(' ').match(new RegExp(`(?:^| )${t.replace(/[^a-z0-9 ]/g, '.')}(?: |$)`))));
  const ids = [...new Set([...(found ? [found.id] : []), ...kin.map((i) => i.id), ...(FAMILY[t] ?? [])])];
  return ids.length ? { label: found?.many ?? normalize(term), traits: [], ids } : undefined;
}

export const mergeExclusions = (list: Exclusion[]): Exclusion => ({
  label: joinWords([...new Set(list.map((x) => x.label))]), traits: [...new Set(list.flatMap((x) => x.traits))], ids: [...new Set(list.flatMap((x) => x.ids))],
  ...(list.some((x) => x.because) ? { because: [...new Set(list.flatMap((x) => x.because ?? []))] } : {}),
});

export const withExclusion = (prefs: Preferences, x: Pick<Exclusion, 'traits' | 'ids'>): Preferences =>
  ({ ...prefs, avoid: [...new Set([...prefs.avoid, ...x.ids])], avoidGroups: [...new Set([...(prefs.avoidGroups ?? []), ...x.traits])] });

/** Whether what is known about an ingredient is enough to rule these traits out. */
export const vouched = (i: Ingredient, traits: Iterable<Trait>): boolean =>
  !i.custom || (!!i.checked && ![...traits].some((t) => i.unsure?.includes(t)));

/** Adds what the name gives away to an ingredient nobody has checked, so older recipes learn new words too. */
export const withHints = (i: Ingredient): Ingredient => {
  if (!i.custom || i.checked) return i;
  const more = hintedTraits(i.name).filter((t) => !i.traits.includes(t));
  return more.length ? { ...i, traits: [...new Set([...i.traits, ...more])] } : i;
};

/** "Never use" search: matching groups first, then the ingredients that match, then the rest of those groups. */
export function searchAvoidable(query: string, all: Ingredient[]): { groups: AllergenGroup[]; ingredients: Ingredient[] } {
  const q = normalize(query);
  if (q.length < 2) return { groups: [], ingredients: [] };
  const one = singular(q);
  const starts = (w: string) => (w.includes(' ') && !q.includes(' ') ? false : w.startsWith(q) || w === one || singular(w) === one);
  const hinted = new Set(hintedTraits(q));
  const groups = allergenGroups.filter((g) => hinted.has(g.id) || [...g.names, ...g.also].some(starts));
  const exact = matchIngredient(all, query);
  const hits = all.filter((i) => i === exact || [i.name, i.one, i.many, ...(i.aliases ?? []), ...otherNames([i.name, i.one, i.many])].some((n) => normalize(n).includes(q) || normalize(n).includes(one)));
  const inside = all.filter((i) => groups.some((g) => i.traits.includes(g.id)));
  return { groups, ingredients: [...new Set([...hits, ...inside])] };
}

/** "Contains peanut butter and soy sauce, which you don’t eat." Null when the dish can be made. */
export function whyBlocked(r: ResolvedRecipe, name: (id: string) => string): string | null {
  const bad = r.lines.filter((l) => l.status === 'missing' && l.reason === 'diet' && !l.amounts.length).map((l) => name(l.line.id));
  return bad.length ? `Contains ${joinWords(bad)}, which you don’t eat.` : null;
}
