import assert from 'node:assert/strict';
import { test } from 'node:test';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';
import { buildRecipe, bundledCatalog, createEngine, emptyDraft, type Ingredient } from '@musskuba/core';
import { migrate, tidy, VERSION, type SavedState } from '../src/data/migrate.ts';

const engine = createEngine(bundledCatalog);
const own = { ...buildRecipe({ ...emptyDraft, title: 'Teta’s koshari', ingredients: '200 g rice\n1 tbsp mystery sauce', steps: 'Boil the rice.' }, engine, 'own_1'), draft: emptyDraft };
const okra: Ingredient = { id: 'my_okra', name: 'Dried okra', one: 'dried okra', many: 'dried okra', category: 'vegetables', traits: [], custom: true, checked: true, icon: 'emoji:🌶️' };
/** Exactly what version 1 of the app wrote. */
const v1 = () => ({
  pantry: ['egg', 'rice', 'my_okra'], favorites: ['shakshuka', 'own_1'], updatedAt: 1766000000000, custom: [okra], own: [own], draft: { ...emptyDraft, title: 'Half written' }, theme: 'dark',
  prefs: { diets: ['halal'], avoid: ['sesame_seeds', 'mushroom', 'shrimp'], cuisines: ['Italian'], maxMinutes: 30, servings: 4, staples: ['salt', 'butter'] },
});

/** Loads through the real storage library, the way the app does. */
async function load(state: unknown, version?: number): Promise<SavedState> {
  const disk = new Map([['musskuba/v1', JSON.stringify({ state, ...(version === undefined ? {} : { version }) })]]);
  const store = createStore<SavedState>()(persist(() => tidy(undefined), {
    name: 'musskuba/v1', version: VERSION, migrate, merge: (s, now) => (s ? tidy(s) : now),
    storage: createJSONStorage(() => ({ getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => { disk.set(k, v); }, removeItem: (k) => { disk.delete(k); } })),
  }));
  await store.persist.rehydrate();
  return store.getState();
}

for (const version of [0, 1, undefined]) test(`a save from version ${version ?? 'unknown'} loads with nothing lost`, async () => {
  const before = v1();
  const s = await load(before, version);
  assert.deepEqual(s.pantry, before.pantry);
  assert.deepEqual(s.favorites, before.favorites);
  assert.deepEqual({ ...s.prefs, avoidGroups: undefined }, { ...before.prefs, avoidGroups: undefined });
  assert.deepEqual(s.prefs.avoidGroups, []);
  assert.equal(s.own.length, 1);
  assert.deepEqual(s.own[0]!.recipe, own.recipe);
  assert.equal(s.custom[0]!.name, 'Dried okra');
  assert.equal(s.custom[0]!.icon, okra.icon);
  assert.equal(s.draft.title, 'Half written');
  assert.equal(s.theme, 'dark');
  assert.equal(s.updatedAt, before.updatedAt);
});

test('the group question waits for grouped ingredients only, and only after the update', async () => {
  assert.deepEqual((await load(v1(), 1)).askGroups, ['sesame_seeds', 'shrimp']);
  const now = { ...v1(), askGroups: [] };
  assert.deepEqual((await load(now, VERSION)).askGroups, []);
});

test('answers about contents from before sesame existed don’t count for sesame', () => {
  const s = migrate({ ...v1(), custom: [okra, { ...okra, id: 'my_mix', name: 'Sesame crackers' }, { ...okra, id: 'my_new', checked: false }] }, 1);
  assert.deepEqual(s.custom[0]!.unsure, ['sesame']);
  assert.deepEqual(s.custom[1]!.traits, ['sesame']);
  assert.equal(s.custom[2]!.unsure, undefined);
});

test('one damaged part doesn’t take the rest with it', async () => {
  for (const broken of [{ prefs: null }, { own: 'x' }, { own: [null, own, { recipe: {} }] }, { custom: [1, okra] }, { draft: null }]) for (const version of [0, 1, 2]) {
    const s = await load({ ...v1(), ...broken }, version);
    assert.deepEqual(s.favorites, ['shakshuka', 'own_1']);
    assert.ok(Array.isArray(s.prefs.avoid) && s.prefs.staples.length > 0);
    if (!('own' in broken)) assert.equal(s.own.length, 1);
  }
  for (const nothing of [null, 5, 'x', []]) assert.deepEqual(migrate(nothing, 0).pantry, []);
});

test('data from a newer version is kept, not dropped', async () => {
  const s = await load({ ...v1(), prefs: { ...v1().prefs, avoidGroups: ['fish'] } }, 9);
  assert.deepEqual(s.prefs.avoidGroups, ['fish']);
  assert.equal(s.own.length, 1);
});

test('version 5: an update changes nothing and marks nothing, and damaged marks don’t take the kitchen with them', () => {
  for (const v of [0, 1, 2, 3, 4]) { const s = migrate({ pantry: ['egg', 'rice'], favorites: ['shakshuka'], recent: ['egg'] }, v); assert.deepEqual(s.soon, {}, String(v)); assert.deepEqual(s.pantry, ['egg', 'rice']); assert.deepEqual(s.favorites, ['shakshuka']); }
  assert.deepEqual(migrate({ pantry: ['egg'], soon: { egg: '2026-12-31', rice: '', onion: 'tomorrow', milk: 5 } }, 5).soon, { egg: '2026-12-31', rice: '', onion: '' });
  for (const bad of [null, 'x', 3, ['egg']]) assert.deepEqual(migrate({ pantry: ['egg'], soon: bad }, 5).soon, {});
});

test('version 6 repairs recipes that were read as two halves, once, and leaves the rest alone', () => {
  const engine = createEngine(bundledCatalog);
  const draft = { ...emptyDraft, title: 'Slaw', ingredients: '4 cups shredded\ngreen cabbage\n1 cup shredded\ncarrots', steps: 'Mix everything together.' };
  const good = buildRecipe(draft, engine, 'own_9');
  // How an older version saved it: "shredded" as an ingredient of its own.
  const shredded = { id: 'my_shredded', name: 'Shredded', one: 'shredded', many: 'shredded', category: 'cupboard' as const, traits: [], custom: true };
  const bad = { ...good, ingredients: [shredded], recipe: { ...good.recipe, lines: [{ id: 'my_shredded', qty: 1200, unit: 'ml' as const, role: 'core' as const, job: 'main' as const }, { id: 'cabbage', qty: 0, unit: 'pcs' as const, role: 'core' as const, job: 'main' as const }] } };
  const s = migrate({ ...v1(), own: [bad, own], pantry: ['egg'] }, 5);
  assert.deepEqual(s.own[0]!.recipe.lines.map((l) => [l.id, l.qty, l.unit]), [['cabbage', 290, 'g'], ['carrot', 1.5, 'pcs']]);
  assert.deepEqual(s.own[0]!.ingredients, []);
  assert.equal(s.own[0]!.draft.ingredients, '4 cups shredded green cabbage\n1 cup shredded carrots');
  assert.deepEqual(s.own[1], migrate({ ...v1(), own: [own] }, 6).own[0]);
  assert.equal(migrate({ ...v1(), language: 'klingon', calories: 0 }, 6).language, 'system');
  assert.equal(migrate({ ...v1(), calories: false }, 6).calories, false);
});

test('version 8 repairs saved recipes: merged lines, kitchen tools, and water that became an ingredient', () => {
  const food = (id: string, name: string) => ({ id, name, one: name.toLowerCase(), many: name.toLowerCase(), category: 'cupboard' as const, traits: [], custom: true });
  const [water, whisk, both] = [food('my_water', 'Water'), food('my_whisk', 'Whisk'), food('my_soy_sauce_1_2_tsp_honey', 'Soy sauce 1/2 tsp honey')];
  const line = (id: string) => ({ id, qty: 1, unit: 'pcs' as const, role: 'core' as const, job: 'main' as const });
  const draft = { ...emptyDraft, title: 'Rice', ingredients: '200 g rice\n2 cups water\n1 whisk\n1 tbsp soy sauce 1/2 tsp honey', steps: 'Boil the rice in the water for 10 minutes.\nStir in the soy sauce.' };
  const good = buildRecipe({ ...draft, ingredients: '200 g rice' }, createEngine(bundledCatalog), 'own_w');
  const bad = { ...good, draft, ingredients: [water, whisk, both], recipe: { ...good.recipe, lines: [line('rice'), line('my_water'), line('my_whisk'), line(both.id)] } };
  const s = migrate({ ...v1(), own: [bad, own], custom: [water], pantry: ['egg'], shopping: [{ id: 'item_foil', name: 'Foil', from: [{ recipeId: '', amounts: [] }], done: false }] }, 7);
  assert.deepEqual(s.own[0]!.recipe.lines.map((l) => l.id), ['rice', 'soy_sauce', 'honey']);
  assert.deepEqual([s.own[0]!.recipe.id, s.own[0]!.recipe.water, s.own[0]!.ingredients, s.custom], ['own_w', [{ qty: 480, unit: 'ml' }], [], []]);
  assert.deepEqual(s.shopping[0]!.name, 'Foil');
  // A recipe that was fine isn't rewritten.
  assert.deepEqual(s.own[1], migrate({ ...v1(), own: [own] }, 8).own[0]);
});

test('version 9 takes remarks off saved ingredients, and recognizes foods the app has learned since', () => {
  const food = (id: string, name: string) => ({ id, name, one: name, many: name, category: 'cupboard' as const, traits: [], custom: true });
  const line = (id: string) => ({ id, qty: 1, unit: 'pcs' as const, role: 'core' as const, job: 'main' as const });
  const saved = (ingredients: string, mine: ReturnType<typeof food>[], id: string) => {
    const draft = { ...emptyDraft, title: 'X', ingredients, steps: 'Mix it.' };
    const good = buildRecipe({ ...draft, ingredients: '200 g rice' }, createEngine(bundledCatalog), id);
    return { ...good, draft, ingredients: mine, recipe: { ...good.recipe, lines: mine.map((i) => line(i.id)) } };
  };
  const messy = saved('1 1/2 c. cherry tomatoes, halved\n2 garlic cloves (minced, $0.12)', [food('my_c_cherry_tomatoes', 'C. cherry tomatoes'), food('my_garlic_cloves', 'garlic cloves $0.12)')], 'a');
  const known = saved('1 tsp garlic powder', [food('my_garlic_powder', 'Garlic powder')], 'b');
  const own = food('my_garlic_powder', 'Garlic powder');
  const ids = (s: ReturnType<typeof migrate>) => s.own.map((o) => o.recipe.lines.map((l) => l.id));
  assert.deepEqual(ids(migrate({ ...v1(), own: [messy, known] }, 8)), [['cherry_tomatoes', 'garlic'], ['garlic_powder']]);
  // Something they made themself, with their own icon or answers, is left alone.
  assert.deepEqual(ids(migrate({ ...v1(), own: [known], custom: [{ ...own, icon: 'emoji:🧄' }] }, 8)), [['my_garlic_powder']]);
  assert.equal(migrate({ ...v1() }, 8).macros, true);
  assert.equal(migrate({ ...v1(), macros: false }, 9).macros, false);
});
