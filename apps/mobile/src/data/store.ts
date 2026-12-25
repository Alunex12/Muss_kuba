import { useDeferredValue, useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  bundledCatalog, createEngine, defaultPreferences, emptyDraft,
  type Amount, type Catalog, type Category, type Draft, type Engine, type Ingredient, type OwnRecipe, type Preferences, type Recipe,
} from '@musskuba/core';
import type { Media } from './pictures';
import { storage } from './storage';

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

interface AppState extends Saved, Mine {
  incoming: Incoming | null;
  /** Per device, so it isn't part of the backup. */
  theme: 'system' | 'light' | 'dark';
  engine: Engine;
  ready: boolean;
  addCustom(name: string, category: Category): void;
  removeCustom(id: string): void;
  setDraft(d: Draft): void;
  saveOwn(r: OwnRecipe): void;
  removeOwn(id: string): void;
  setOwn(own: OwnRecipe[]): void;
  toggle(id: string): void;
  addToPantry(ids: string[]): void;
  setPantry(ids: string[]): void;
  toggleFavorite(id: string): void;
  setPrefs(p: Partial<Preferences>): void;
  useCatalog(c: Catalog): void;
  replace(s: Saved): void;
}

const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

// The published preview opens with a stocked kitchen. The real app starts empty.
const demo = process.env.EXPO_PUBLIC_DEMO === '1';
const demoPantry = ['egg', 'onion', 'garlic', 'bell_pepper', 'canned_tomatoes', 'cumin', 'paprika', 'pasta', 'mushroom', 'yogurt', 'butter', 'cheddar', 'chickpeas', 'rice', 'lemon', 'parsley', 'flour', 'milk', 'baking_powder', 'sugar', 'banana', 'stock'];

/** The catalog plus everything the person added. */
const engineWith = (catalog: Catalog, { custom, own }: Pick<Mine, 'custom' | 'own'>): Engine => {
  const added = new Map(custom.map((i) => [i.id, i]));
  for (const i of own.flatMap((o) => o.ingredients)) {
    const old = added.get(i.id);
    added.set(i.id, old ? { ...old, traits: [...new Set([...old.traits, ...i.traits])], checked: !!old.checked || !!i.checked } : i);
  }
  const ingredients = [...catalog.ingredients.filter((i) => !i.custom), ...added.values()];
  const known = new Set(ingredients.map((i) => i.id));
  const recipes: Recipe[] = [...catalog.recipes.filter((r) => !r.custom), ...own.map((o) => o.recipe).filter((r) => r.lines.every((l) => known.has(l.id)))];
  return createEngine({ ...catalog, ingredients, recipes });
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

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      const edit = (part: Partial<Saved>) => set({ ...part, updatedAt: Date.now() });
      /** Rebuilds the engine around a change to what the person added. */
      const mine = (part: Partial<Pick<Mine, 'custom' | 'own'>>) => {
        const next = { custom: part.custom ?? get().custom, own: part.own ?? get().own };
        const engine = engineWith(get().engine.catalog, next);
        set({ ...next, engine, ...clean(engine, get()) });
      };
      return {
        engine: createEngine(bundledCatalog),
        ready: false,
        custom: [], own: [], draft: emptyDraft, incoming: null, theme: 'system',
        addCustom: (raw, category) => {
          const name = raw.trim().replace(/\s+/g, ' ');
          const id = `my_${Date.now().toString(36)}`;
          mine({ custom: [...get().custom, { id, name: name.charAt(0).toUpperCase() + name.slice(1), one: name.toLowerCase(), many: name.toLowerCase(), category, traits: [], custom: true }] });
          edit({ pantry: [...get().pantry, id] });
        },
        removeCustom: (id) => { mine({ custom: get().custom.filter((i) => i.id !== id) }); edit({ pantry: get().pantry.filter((x) => x !== id) }); },
        setDraft: (draft) => set({ draft }),
        saveOwn: (r) => mine({ own: [...get().own.filter((o) => o.recipe.id !== r.recipe.id), { ...r, synced: false }] }),
        removeOwn: (id) => mine({ own: get().own.filter((o) => o.recipe.id !== id) }),
        setOwn: (own) => mine({ own }),
        pantry: demo ? demoPantry : [], favorites: demo ? ['shakshuka'] : [], prefs: defaultPreferences, updatedAt: 0,
        toggle: (id) => edit({ pantry: flip(get().pantry, id) }),
        addToPantry: (ids) => edit({ pantry: [...new Set([...get().pantry, ...ids])] }),
        setPantry: (pantry) => edit({ pantry }),
        toggleFavorite: (id) => edit({ favorites: flip(get().favorites, id) }),
        setPrefs: (p) => edit({ prefs: { ...get().prefs, ...p } }),
        useCatalog: (c) => { const engine = engineWith(c, get()); set({ engine, ...clean(engine, get()) }); },
        replace: (s) => set(clean(get().engine, s)),
      };
    },
    {
      name: 'musskuba/v1', version: 1, storage: createJSONStorage(() => storage),
      partialize: ({ pantry, favorites, prefs, updatedAt, custom, own, draft, theme }): Saved & Mine & Pick<AppState, 'theme'> => ({ pantry, favorites, prefs, updatedAt, custom, own, draft, theme }),
      merge: (saved, current) => {
        if (!saved) return current;
        const s = saved as Saved & Partial<Mine & Pick<AppState, 'theme'>>;
        const added = { custom: s.custom ?? [], own: s.own ?? [] };
        const engine = engineWith(current.engine.catalog, added);
        return { ...current, ...added, theme: s.theme ?? 'system', draft: { ...emptyDraft, ...s.draft }, engine, ...clean(engine, s) };
      },
      onRehydrateStorage: () => () => useApp.setState({ ready: true }),
    },
  ),
);

/** Ranks on the phone, and lets taps paint first when the list is long. */
export function useSuggestions() {
  const { engine, pantry, prefs, favorites } = useApp();
  const later = useDeferredValue(pantry);
  return useMemo(() => engine.suggest(later, prefs, { favorites, limit: 60 }).filter((s) => s.missing.length <= 3), [engine, later, prefs, favorites]);
}

/** "30 minutes, Italian", or just the time when there is no cuisine. */
export const facts = (r: Recipe) => `${r.minutes} ${r.minutes === 1 ? 'minute' : 'minutes'}${r.cuisine === 'Other' ? '' : `, ${r.cuisine}`}`;

export const amountName = (engine: Engine, a: Amount, i: Ingredient = engine.ingredient(a.id)) => {
  return a.unit === 'pcs' && a.qty <= 1 ? i.one : a.unit === 'can' ? i.many.replace(/^canned /, '') : i.many;
};
