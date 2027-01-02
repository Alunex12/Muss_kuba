import {
  buildRecipe, bundledCatalog, createEngine, defaultPreferences, emptyDraft, groupsOf, hintedTraits, joinWrapped,
  doneness, isDay, isWater, matchIngredient, tidyDraft, type Doneness, type Draft, type Ingredient, type OwnRecipe, type Preferences, type Soon, type ToBuy,
} from '@musskuba/core';
import { tidySession, type Session } from './session.ts';
import { tidyTranslations, type Translations } from './translations.ts';

/**
 * The format of what is saved on the phone. Raise it whenever that format changes, and add a step below.
 * Without a step, everything saved by an older version would be thrown away.
 */
export const VERSION = 9;

export interface SavedState {
  pantry: string[];
  favorites: string[];
  prefs: Preferences;
  updatedAt: number;
  custom: Ingredient[];
  own: OwnRecipe[];
  draft: Draft;
  theme: 'system' | 'light' | 'dark';
  /** The language of the app. New in version 6, as is showing calories. */
  language: 'system' | 'en' | 'fr' | 'ar';
  calories: boolean;
  /** New in version 9. Shown, until someone hides them. */
  macros: boolean;
  /** Ingredients under "Never use" from before groups existed. The app asks once whether each means the whole group. */
  askGroups: string[];
  /** The dish being cooked, with its step and timers. */
  cooking: Session | null;
  /** The first launch still has to ask what someone can't eat. Never true for people who used the app before version 4. */
  welcome: boolean;
  /** Ingredients used lately, for the first row in Kitchen. */
  recent: string[];
  shopping: ToBuy[];
  /** What to use soon, with or without a date. New in version 5, and empty for everyone before. */
  soon: Soon;
  /** Recipes in another language, beside the original. New in version 7, and empty for everyone before. */
  translations: Translations;
}

type Loose = Record<string, unknown>;
const object = (x: unknown): Loose => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Loose) : {});
const texts = (x: unknown, or: string[] = []): string[] => (Array.isArray(x) ? [...new Set(x.filter((t): t is string => typeof t === 'string'))] : or);
const isIngredient = (x: unknown): x is Ingredient => typeof object(x).id === 'string' && typeof object(x).name === 'string' && Array.isArray(object(x).traits);
const isOwn = (x: unknown): x is OwnRecipe => { const r = object(object(x).recipe); return typeof r.id === 'string' && Array.isArray(r.lines) && Array.isArray(r.steps) && Array.isArray(object(x).ingredients); };

const tidyItem = (x: unknown): ToBuy[] => {
  const { id, from, done, name } = object(x);
  if (typeof id !== 'string' || !Array.isArray(from)) return [];
  const parts = from.map(object).flatMap((f) => (typeof f.recipeId === 'string' && Array.isArray(f.amounts)
    ? [{ recipeId: f.recipeId, amounts: f.amounts.map(object).filter((a) => typeof a.qty === 'number' && Number.isFinite(a.qty) && typeof a.unit === 'string') as unknown as ToBuy['from'][number]['amounts'] }] : []));
  return parts.length ? [{ id, from: parts, done: done === true, ...(typeof name === 'string' && name ? { name } : {}) }] : [];
};

/** Makes anything that was saved usable. One damaged part never takes the rest with it. */
export function tidy(saved: unknown): SavedState {
  const s = object(saved);
  const { steak, reminders, ...p } = object(s.prefs);
  return {
    pantry: texts(s.pantry), favorites: texts(s.favorites),
    prefs: {
      ...defaultPreferences, ...(p as Partial<Preferences>),
      diets: texts(p.diets) as Preferences['diets'], avoid: texts(p.avoid), avoidGroups: texts(p.avoidGroups) as NonNullable<Preferences['avoidGroups']>, cuisines: texts(p.cuisines) as Preferences['cuisines'],
      staples: texts(p.staples, defaultPreferences.staples), servings: typeof p.servings === 'number' ? p.servings : defaultPreferences.servings, maxMinutes: typeof p.maxMinutes === 'number' ? p.maxMinutes : null,
      ...(doneness.some((d) => d.id === steak) ? { steak: steak as Doneness } : {}), ...(reminders === false ? { reminders: false } : {}),
    },
    updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0,
    custom: Array.isArray(s.custom) ? s.custom.filter(isIngredient) : [],
    own: Array.isArray(s.own) ? s.own.filter(isOwn) : [],
    draft: { ...emptyDraft, ...object(s.draft) },
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
    language: s.language === 'en' || s.language === 'fr' || s.language === 'ar' ? s.language : 'system', calories: s.calories !== false, macros: s.macros !== false,
    askGroups: texts(s.askGroups),
    cooking: tidySession(s.cooking),
    welcome: s.welcome === true, recent: texts(s.recent), shopping: Array.isArray(s.shopping) ? s.shopping.flatMap(tidyItem) : [],
    translations: tidyTranslations(s.translations),
    // A mark with a damaged date stays a mark.
    soon: Object.fromEntries(Object.entries(object(s.soon)).filter(([, by]) => typeof by === 'string').map(([id, by]) => [id, isDay(by) ? by : ''])),
  };
}

/** Version 2 added allergen groups and sesame. */
function toGroups(s: SavedState): SavedState {
  // "What does it contain?" had no Sesame before, so an answer from then says nothing about it.
  const update = (i: Ingredient): Ingredient => {
    if (!i.checked || i.traits.includes('sesame')) return i;
    return hintedTraits(i.name).includes('sesame') ? { ...i, traits: [...i.traits, 'sesame'] } : { ...i, unsure: ['sesame'] };
  };
  const custom = s.custom.map(update);
  const own = s.own.map((o) => ({ ...o, ingredients: o.ingredients.map(update) }));
  const known = new Map([...bundledCatalog.ingredients, ...own.flatMap((o) => o.ingredients), ...custom].map((i) => [i.id, i]));
  return { ...s, custom, own, askGroups: s.prefs.avoid.filter((id) => { const i = known.get(id); return !!i && groupsOf(i).length > 0; }) };
}

/** Version 3 added the dish being cooked, and chili oil to the sesame, soy and nuts groups. */
const toCooking = (s: SavedState): SavedState => (s.prefs.avoid.includes('chili_oil') ? { ...s, askGroups: [...new Set([...s.askGroups, 'chili_oil'])] } : s);

/** Version 6 joins ingredients that were read as two halves ("4 cups shredded" / "green cabbage"), and weighs or counts solid foods that were measured in cups. */
function toWhole(s: SavedState): SavedState {
  const cups = /\b(?:cups?|tasses?)\b/i;
  const engine = createEngine({ ...bundledCatalog, ingredients: [...bundledCatalog.ingredients, ...new Map([...s.own.flatMap((o) => o.ingredients), ...s.custom].filter((i) => i.custom).map((i) => [i.id, i])).values()] });
  const own = s.own.map((o) => {
    const text = o.draft?.ingredients;
    if (typeof text !== 'string' || !text.trim() || typeof o.draft.steps !== 'string') return o;
    const ingredients = joinWrapped(text.split('\n'), engine.catalog.ingredients).join('\n');
    if (ingredients === text && !cups.test(text)) return o;
    // A recipe that can't be read again stays the way it was.
    try { return { ...o, ...buildRecipe({ ...emptyDraft, ...o.draft, ingredients }, engine, o.recipe.id), synced: false }; } catch { return o; }
  });
  return { ...s, own };
}

/**
 * Version 8 takes two ingredients on one line apart, leaves kitchen tools out, and no longer counts water as an ingredient.
 * Version 9 takes remarks off the ingredients ("(Note 1)", "$0.99"), and knows more foods, so what was saved as a new ingredient may be one of the app's own by now.
 */
function toClean(s: SavedState): SavedState {
  const water = (i: Ingredient) => isWater(i.name);
  const custom = s.custom.filter((i) => !water(i));
  const engine = createEngine({ ...bundledCatalog, ingredients: [...bundledCatalog.ingredients, ...new Map([...s.own.flatMap((o) => o.ingredients), ...custom].filter((i) => i.custom && !water(i)).map((i) => [i.id, i])).values()] });
  const own = s.own.map((o) => {
    const text = o.draft?.ingredients;
    if (typeof text !== 'string' || !text.trim() || typeof o.draft.steps !== 'string') return o;
    const draft = { ...emptyDraft, ...o.draft };
    const better = tidyDraft(draft, engine.catalog.ingredients);
    const ours = (i: Ingredient) => !!i.custom && !i.checked && !custom.some((c) => c.id === i.id) && !!matchIngredient(bundledCatalog.ingredients, i.name);
    // Nothing to eat left, such as plain boiled water: then it stays the way it was.
    if ((better === draft && !o.ingredients.some(ours)) || !better.ingredients.trim()) return o;
    try { return { ...o, ...buildRecipe(better, engine, o.recipe.id), synced: false }; } catch { return o; }
  });
  return { ...s, custom, own };
}

/** Brings data saved by any older version up to date. Data from a newer version is kept as it is. */
export function migrate(saved: unknown, version: number): SavedState {
  let s = tidy(saved);
  if (version < 2) s = toGroups(s);
  if (version < 3) s = toCooking(s);
  // Version 4 added the first launch, recently used ingredients and the shopping list. Whoever has something saved isn't new.
  if (version < 4) s = { ...s, welcome: false, recent: s.pantry.slice(-8).reverse() };
  if (version < 6) s = toWhole(s);
  if (version < 9) s = toClean(s);
  return s;
}
