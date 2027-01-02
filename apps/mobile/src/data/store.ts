import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { AppState as Phone } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  addByHand, addDays, addToList, bundledCatalog, createEngine, dayOf, kinSwaps, suggestIcon, defaultPreferences, emptyDraft, excludedTraits, groupsOf, isOne, readToBuy, urgency, withHints, withRecent,
  type About, type Amount, type Catalog, type Draft, type Engine, type Ingredient, type Lang, type OwnRecipe, type Overrides, type Preferences, type Recipe, type Reply, type Soon, type ToBuy, type Trait,
} from '@musskuba/core';
import type { Media } from './pictures';
import type { Found } from './reader';
import { migrate, tidy, VERSION, type SavedState } from './migrate';
import { pinned, type Session } from './session';
import { storage } from './storage';
import { forget, merged, type Translation, type Translations } from './translations';

export interface Saved { pantry: string[]; favorites: string[]; prefs: Preferences; updatedAt: number }

interface Mine {
  /** Ingredients added from the kitchen search. */
  custom: Ingredient[];
  /** Recipes people added, each with the ingredients the catalog lacks. */
  own: OwnRecipe[];
  /** The "Add a recipe" form, kept so leaving the screen or reloading loses nothing. */
  draft: Draft;
}

/** Something shared from another app, such as a TikTok link or a screenshot. Waits here for the "Add a recipe" screen. */
export interface Incoming { url: string | null; text: string; media: Media[] }

/** One line of the conversation with the helper. Forgotten when the app closes. */
/** `offered`: a suggestion that was tapped, so it is shown in the app's language. What someone typed stays as it is. `used` is the swap that was chosen. */
export type Said = { from: 'me'; text: string; offered?: true } | ({ from: 'helper'; done?: boolean; used?: string } & Reply);

export interface Batch { items: (Found & { on: boolean })[]; whole?: Draft }

interface AppState extends Saved, Mine {
  chat: Said[];
  chatAbout?: About;
  incoming: Incoming | null;
  /** Several recipes read at once, waiting to be saved. Stays while the app is open. */
  batch: Batch | null;
  /** Grouped ingredients under "Never use" still waiting for the question "only this, or the whole group?". */
  askGroups: string[];
  welcome: boolean;
  recent: string[];
  shopping: ToBuy[];
  setShopping(list: ToBuy[]): void;
  /** Per device, like the languages that were downloaded for it. */
  translations: Translations;
  /** Shows a recipe in a language, or its original again. */
  showIn(recipeId: string, t: Pick<Translation, 'to' | 'on'>): void;
  addTranslated(recipeId: string, to: Lang, texts: Record<string, string>): void;
  /** What to use soon. A mark goes away with the ingredient. */
  soon: Soon;
  /** A day, '' for no date, or null to take the mark away. */
  setSoon(id: string, by: string | null): void;
  /** Puts what a dish still needs on the shopping list. */
  addMissing(recipeId: string, need: Amount[]): void;
  /** Puts what someone typed on the list: "2 onions, milk". Gives back how many things that were. */
  buy(text: string): number;
  /** Puts one ingredient on the list, without an amount. */
  buyOne(id: string): void;
  /** The dish being cooked, or the last one left before the end. */
  cooking: Session | null;
  startCooking(recipeId: string, servings: number, overrides: Overrides): void;
  /** Saves a change to the dish being cooked. Null when it is finished. */
  setCooking(s: Session | null): void;
  /** The ingredient that question is about, when it was just picked in Preferences. */
  asking: string | null;
  /** Per device, so it isn't part of the backup. */
  theme: 'system' | 'light' | 'dark';
  language: 'system' | 'en' | 'fr' | 'ar';
  calories: boolean;
  /** Protein, carbohydrates and fat, beside the calories. */
  macros: boolean;
  engine: Engine;
  ready: boolean;
  /** Adds or changes an ingredient of the person's own. A new one also goes in the kitchen. */
  saveCustom(i: Ingredient): void;
  removeCustom(id: string): void;
  setDraft(d: Draft): void;
  saveOwn(r: OwnRecipe): void;
  removeOwn(id: string): void;
  setOwn(own: OwnRecipe[]): void;
  /** `shown` is how many of the recently used ingredients are on screen. Those keep their place. */
  toggle(id: string, shown?: number): void;
  addToPantry(ids: string[]): void;
  /** `soon` brings marks back too, for Undo. */
  setPantry(ids: string[], soon?: Soon): void;
  toggleFavorite(id: string): void;
  setPrefs(p: Partial<Preferences>): void;
  /** Adds an ingredient to "Never use", asking about its group first when it has one. */
  avoid(id: string): void;
  /** The answer: the groups to leave out, or none for only the ingredient itself. */
  answerGroups(id: string, groups: Trait[]): void;
  useCatalog(c: Catalog): void;
  replace(s: Saved): void;
}

const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

// The published preview opens with a stocked kitchen. The real app starts empty.
const demo = process.env.EXPO_PUBLIC_DEMO === '1';
const demoPantry = ['egg', 'onion', 'garlic', 'bell_pepper', 'canned_tomatoes', 'cumin', 'paprika', 'pasta', 'mushroom', 'yogurt', 'butter', 'cheddar', 'chickpeas', 'rice', 'lemon', 'parsley', 'flour', 'milk', 'baking_powder', 'sugar', 'banana', 'stock'];

/** The catalog plus everything the person added. */
const engineWith = (catalog: Catalog, { custom, own }: Pick<Mine, 'custom' | 'own'>): Engine => {
  const added = new Map(custom.map((i) => [i.id, withHints(i)]));
  for (const i of own.flatMap((o) => o.ingredients).map(withHints)) {
    const old = added.get(i.id);
    added.set(i.id, old ? { ...old, traits: [...new Set([...old.traits, ...i.traits])], checked: !!old.checked || !!i.checked } : i);
  }
  // Something of their own always has an icon: a guess from its name, until they pick one.
  const ingredients = [...catalog.ingredients.filter((i) => !i.custom), ...[...added.values()].map((i) => (i.icon ? i : { ...i, icon: suggestIcon(i.name, i.traits) }))];
  const known = new Set(ingredients.map((i) => i.id));
  const recipes: Recipe[] = [...catalog.recipes.filter((r) => !r.custom), ...own.map((o) => o.recipe).filter((r) => r.lines.every((l) => known.has(l.id)))];
  const substitutions = catalog.substitutions.filter((x) => !x.id.endsWith('@kin'));
  // Burrata at home can go in a dish with mozzarella, and the other way around.
  return createEngine({ ...catalog, ingredients, recipes, substitutions: [...substitutions, ...kinSwaps({ ...catalog, ingredients, substitutions })] });
};

/** Drops ids that a newer catalog no longer has. */
const clean = (engine: Engine, s: Saved): Saved => {
  const known = new Set(engine.catalog.ingredients.map((i) => i.id));
  const keep = (ids: string[]) => ids.filter((id) => known.has(id));
  return {
    updatedAt: s.updatedAt, pantry: keep(s.pantry), favorites: s.favorites.filter((id) => engine.recipe(id)),
    prefs: { ...defaultPreferences, ...s.prefs, avoid: keep(s.prefs.avoid), staples: keep(s.prefs.staples) },
  };
};

/** Questions that still matter: the ingredient is still there and its whole group isn't out already. */
const waiting = (engine: Engine, ids: string[], prefs: Preferences): string[] => {
  const out = excludedTraits(prefs);
  return ids.filter((id) => prefs.avoid.includes(id) && groupsOf(engine.ingredient(id)).some((g) => !out.has(g)));
};

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      const edit = (part: Partial<Saved>) => set({ ...part, updatedAt: Date.now() });
      /** Rebuilds the engine around a change to what the person added. */
      const mine = (part: Partial<Pick<Mine, 'custom' | 'own'>>) => {
        const next = { custom: part.custom ?? get().custom, own: part.own ?? get().own };
        const engine = engineWith(get().engine.catalog, next);
        const known = new Set(engine.catalog.ingredients.map((i) => i.id));
        set({ ...next, engine, ...clean(engine, get()), recent: get().recent.filter((id) => known.has(id)), shopping: get().shopping.filter((x) => x.name || known.has(x.id)) });
      };
      return {
        engine: createEngine(bundledCatalog),
        ready: false,
        custom: [], own: [], draft: emptyDraft, incoming: null, batch: null, cooking: null, welcome: !demo, recent: [], shopping: [], translations: {}, soon: (demo ? { mushroom: addDays(dayOf(Date.now()), 2), yogurt: '' } : {}) as Soon, askGroups: [], asking: null, theme: 'system', language: 'system', calories: true, macros: true, chat: [],
        saveCustom: (i) => {
          const isNew = !get().engine.catalog.ingredients.some((x) => x.id === i.id);
          mine({ custom: [...get().custom.filter((x) => x.id !== i.id), i] });
          if (isNew) edit({ pantry: [...get().pantry, i.id] });
        },
        removeCustom: (id) => { mine({ custom: get().custom.filter((i) => i.id !== id) }); edit({ pantry: get().pantry.filter((x) => x !== id) }); },
        setDraft: (draft) => set({ draft }),
        saveOwn: (r) => mine({ own: [...get().own.filter((o) => o.recipe.id !== r.recipe.id), { ...r, synced: false }] }),
        removeOwn: (id) => { mine({ own: get().own.filter((o) => o.recipe.id !== id) }); if (get().cooking?.recipeId === id) set({ cooking: null }); set({ translations: forget(get().translations, id) }); },
        setOwn: (own) => mine({ own }),
        pantry: demo ? demoPantry : [], favorites: demo ? ['shakshuka'] : [], prefs: defaultPreferences, updatedAt: 0,
        toggle: (id, shown) => { set({ recent: withRecent(get().recent, id, shown) }); edit({ pantry: flip(get().pantry, id) }); },
        setSoon: (id, by) => { const { [id]: _, ...rest } = get().soon; set({ soon: by === null ? rest : { ...rest, [id]: by } }); },
        setShopping: (shopping) => set({ shopping }),
        showIn: (id, t) => set({ translations: { ...get().translations, [id]: { texts: get().translations[id]?.texts ?? {}, to: t.to, on: t.on } } }),
        addTranslated: (id, to, texts) => set({ translations: merged(get().translations, id, to, texts) }),
        addMissing: (recipeId, need) => set({ shopping: addToList(get().shopping, recipeId, need) }),
        buyOne: (id) => set({ shopping: addByHand(get().shopping, [{ id, amounts: [] }]) }),
        buy: (text) => { const items = readToBuy(text, get().engine.catalog.ingredients); if (items.length) set({ shopping: addByHand(get().shopping, items) }); return items.length; },
        addToPantry: (ids) => { set({ recent: [...ids].reverse().reduce((r, id) => withRecent(r, id), get().recent) }); edit({ pantry: [...new Set([...get().pantry, ...ids])] }); },
        setPantry: (pantry, soon) => { if (soon) set({ soon, pantry }); edit({ pantry }); },
        toggleFavorite: (id) => edit({ favorites: flip(get().favorites, id) }),
        setPrefs: (p) => edit({ prefs: { ...get().prefs, ...p } }),
        startCooking: (recipeId, servings, overrides) => {
          const { engine, pantry, prefs } = get();
          const dish = engine.resolve(engine.recipe(recipeId)!, pantry, prefs, { servings, overrides });
          set({ cooking: { recipeId, servings, overrides: pinned(dish), step: 0, ticked: [], timers: [], savedAt: Date.now() } });
        },
        setCooking: (s) => set({ cooking: s && { ...s, savedAt: Date.now() } }),
        avoid: (id) => {
          const { engine, prefs } = get();
          const groups = groupsOf(engine.ingredient(id));
          const out = excludedTraits(prefs);
          // Already covered by a group or a diet chip: there is nothing left to ask.
          if (groups.some((g) => !out.has(g))) set({ asking: id });
          else edit({ prefs: { ...prefs, avoid: [...new Set([...prefs.avoid, id])] } });
        },
        answerGroups: (id, groups) => {
          const { prefs, engine, askGroups } = get();
          const avoid = groups.length ? prefs.avoid.filter((x) => x !== id) : [...new Set([...prefs.avoid, id])];
          const next = { ...prefs, avoid, avoidGroups: [...new Set([...(prefs.avoidGroups ?? []), ...groups])] };
          set({ asking: null, askGroups: waiting(engine, askGroups.filter((x) => x !== id), next) });
          edit({ prefs: next });
        },
        useCatalog: (c) => { const engine = engineWith(c, get()); set({ engine, ...clean(engine, get()) }); },
        // A backup from an older version knows nothing about groups. That must not switch them off.
        replace: (s) => set(clean(get().engine, { ...s, prefs: { ...(get().prefs.steak ? { steak: get().prefs.steak } : {}), ...(get().prefs.reminders === false ? { reminders: false } : {}), ...s.prefs, avoidGroups: s.prefs.avoidGroups ?? get().prefs.avoidGroups ?? [] } })),
      };
    },
    {
      name: 'musskuba/v1', version: VERSION, storage: createJSONStorage(() => storage), migrate,
      partialize: ({ pantry, favorites, prefs, updatedAt, custom, own, draft, theme, language, calories, macros, askGroups, cooking, welcome, recent, shopping, soon, translations }): SavedState => ({ pantry, favorites, prefs, updatedAt, custom, own, draft, theme, language, calories, macros, askGroups, cooking, welcome, recent, shopping, soon, translations }),
      merge: (saved, current) => {
        if (!saved) return current;
        const s = tidy(saved);
        const engine = engineWith(current.engine.catalog, s);
        const kept = clean(engine, s);
        const known = new Set(engine.catalog.ingredients.map((i) => i.id));
        const lists = { welcome: s.welcome, recent: s.recent.filter((id) => known.has(id)), shopping: s.shopping.filter((x) => x.name || known.has(x.id)), soon: s.soon, translations: s.translations };
        return { ...current, ...lists, custom: s.custom, own: s.own, theme: s.theme, language: s.language, calories: s.calories, macros: s.macros, draft: s.draft, engine, ...kept, cooking: s.cooking && engine.recipe(s.cooking.recipeId) ? s.cooking : null, askGroups: waiting(engine, s.askGroups, kept.prefs) };
      },
      // If the save can't be read, someone did use the app before, so the first launch stays away.
      onRehydrateStorage: () => (_, error) => useApp.setState(error ? { ready: true, welcome: false } : { ready: true }),
    },
  ),
);

/** A mark without its ingredient means nothing. Every way out of the kitchen comes past here. */
useApp.subscribe((now, before) => {
  if (now.pantry === before.pantry && now.soon === before.soon) return;
  const kept = Object.entries(now.soon).filter(([id]) => now.pantry.includes(id));
  if (kept.length < Object.keys(now.soon).length) useApp.setState({ soon: Object.fromEntries(kept) });
});

/** Which day it is. Looks again when the app comes back, so yesterday's "today" doesn't stay. */
export function useToday(): string {
  const [day, setDay] = useState(() => dayOf(Date.now()));
  useEffect(() => { const sub = Phone.addEventListener('change', () => setDay(dayOf(Date.now()))); return () => sub.remove(); }, []);
  return day;
}
export function useUrgent(): Record<string, number> {
  const soon = useApp((x) => x.soon);
  const today = useToday();
  return useMemo(() => urgency(soon, today), [soon, today]);
}

const iconMaps = new WeakMap<Engine, Map<string, string>>();
/** The icon someone chose for their own ingredient, if any. */
export function iconOf(engine: Engine, id: string): string | undefined {
  let map = iconMaps.get(engine);
  if (!map) iconMaps.set(engine, map = new Map(engine.catalog.ingredients.flatMap((i) => (i.icon ? [[i.id, i.icon] as const] : []))));
  return map.get(id);
}

/** Ranks on the phone, and lets taps paint first when the list is long. */
export function useSuggestions() {
  const { engine, pantry, prefs, favorites } = useApp();
  const later = useDeferredValue(pantry);
  const urgent = useUrgent();
  return useMemo(() => engine.suggest(later, prefs, { favorites, limit: 60, urgent }).filter((s) => s.missing.length <= 3), [engine, later, prefs, favorites, urgent]);
}

/** "30 minutes, Italian", or just the time when there is no cuisine. Meal types come last. */
export const facts = (r: Recipe) => `${r.minutes} ${r.minutes === 1 ? 'minute' : 'minutes'}${r.cuisine === 'Other' ? '' : `, ${r.cuisine}`}${r.meals?.length ? `, ${r.meals.join(', ').toLowerCase()}` : ''}`;

export const amountName = (engine: Engine, a: Amount, i: Ingredient = engine.ingredient(a.id)) => {
  return isOne(a) ? i.one : a.unit === 'can' ? i.many.replace(/^canned /, '') : i.many;
};
