import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bundledCatalog as catalog, createEngine, defaultPreferences as prefs, dietExcludes, formatAmount, formatQty,
  type Diet, type Preferences,
} from '../src/index.ts';

const engine = createEngine(catalog);
const get = (id: string) => engine.recipe(id)!;
const line = (r: ReturnType<typeof engine.resolve>, id: string) => r.lines.find((l) => l.line.id === id)!;
const withPrefs = (p: Partial<Preferences>): Preferences => ({ ...prefs, ...p });

test('catalog: ids are unique and every reference exists', () => {
  const ids = new Set(catalog.ingredients.map((i) => i.id));
  assert.equal(ids.size, catalog.ingredients.length);
  assert.equal(new Set(catalog.recipes.map((r) => r.id)).size, catalog.recipes.length);
  assert.equal(new Set(catalog.substitutions.map((s) => s.id)).size, catalog.substitutions.length);
  for (const s of catalog.substitutions) {
    assert.ok(ids.has(s.for), s.id);
    s.use.forEach((p) => assert.ok(ids.has(p.id), `${s.id}: ${p.id}`));
  }
  for (const r of catalog.recipes) {
    const own = new Set(r.lines.map((l) => l.id));
    r.lines.forEach((l) => assert.ok(ids.has(l.id), `${r.id}: ${l.id}`));
    const mentioned = new Set<string>();
    for (const s of r.steps) {
      for (const m of s.text.matchAll(/[{[](\w+)/g)) { assert.ok(own.has(m[1]!), `${r.id}: ${m[1]}`); mentioned.add(m[1]!); }
      if (typeof s.timer === 'string') assert.ok(engine.ingredient(s.timer).mins, `${r.id}: timer ${s.timer}`);
    }
    own.forEach((id) => assert.ok(mentioned.has(id), `${r.id} never uses ${id}`));
  }
});

test('catalog: optional ingredients are only mentioned inside conditional text', () => {
  for (const r of catalog.recipes) for (const l of r.lines.filter((x) => x.role === 'optional')) {
    for (const s of r.steps) assert.ok(!s.text.replace(/\[[^\]]*\]/g, '').includes(`{${l.id}`), `${r.id}: ${l.id}`);
  }
});

test('catalog: every substitution applies to at least one recipe', () => {
  for (const s of catalog.substitutions) {
    const hit = catalog.recipes.some((r) => r.lines.some((l) => l.id === s.for && (!s.jobs || s.jobs.includes(l.job))));
    assert.ok(hit, `unused: ${s.id}`);
  }
});

test('an egg can be swapped where it binds, but not where it is the dish', () => {
  const pancakes = engine.resolve(get('pancakes'), ['flour', 'milk', 'baking_powder', 'butter', 'sugar', 'banana'], prefs);
  assert.equal(line(pancakes, 'egg').status, 'swapped');
  assert.equal(line(pancakes, 'egg').amounts[0]!.id, 'banana');
  const omelette = engine.resolve(get('omelette'), ['banana', 'yogurt', 'butter', 'cheddar'], prefs);
  assert.equal(line(omelette, 'egg').status, 'missing');
  assert.equal(line(omelette, 'egg').options.length, 0);
});

test('swapping the protein rewrites the steps and the timer', () => {
  const home = ['rice', 'onion', 'garlic', 'stock', 'paprika'];
  const step = (extra: string) => engine.steps(engine.resolve(get('chicken-rice'), [...home, extra], prefs))[1]!;
  assert.match(step('chicken').text, /no pink in the middle/);
  assert.equal(step('chicken').minutes, 8);
  assert.match(step('shrimp').text, /pink, opaque and curled/);
  assert.equal(step('shrimp').minutes, 3);
  assert.doesNotMatch(step('shrimp').text, /chicken/);
});

test('multi-part swaps need every part', () => {
  const base = ['pasta', 'mushroom', 'garlic', 'parmesan'];
  assert.equal(line(engine.resolve(get('mushroom-pasta'), [...base, 'milk'], prefs), 'cream').status, 'missing');
  const r = engine.resolve(get('mushroom-pasta'), [...base, 'milk', 'butter'], prefs);
  assert.deepEqual(line(r, 'cream').amounts.map((a) => a.id), ['milk', 'butter']);
});

test('no diet ever lets an excluded ingredient through', () => {
  const everything = catalog.ingredients.map((i) => i.id);
  for (const diet of Object.keys(dietExcludes) as Diet[]) {
    const p = withPrefs({ diets: [diet] });
    for (const pantry of [everything, ['rice', 'garlic', 'egg', 'chickpeas', 'lemon']]) {
      for (const s of engine.suggest(pantry, p, { limit: 999 })) for (const l of s.lines) {
        const shown = [...l.amounts.map((a) => a.id), ...l.options.flatMap((o) => o.sub.use.map((u) => u.id))];
        for (const id of shown) for (const t of engine.ingredient(id).traits) {
          assert.ok(!dietExcludes[diet].includes(t), `${diet}: ${id} in ${s.recipe.id}`);
        }
      }
    }
  }
});

test('avoided ingredients are replaced even when they are at home', () => {
  const r = engine.resolve(get('tacos'), ['beef', 'lentils', 'tortillas', 'onion'], withPrefs({ diets: ['vegetarian'] }));
  assert.equal(line(r, 'beef').amounts[0]!.id, 'lentils');
  assert.equal(line(r, 'beef').reason, 'diet');
});

test('the catalog has no pork and no alcohol', () => {
  for (const i of catalog.ingredients) assert.ok(!i.traits.includes('pork') && !i.traits.includes('alcohol'), i.id);
});

test('suggestions: ready recipes come first, and preferences move the order', () => {
  const pantry = ['pasta', 'canned_tomatoes', 'garlic', 'basil', 'egg', 'onion', 'bell_pepper', 'cumin', 'paprika'];
  const list = engine.suggest(pantry, prefs);
  const firstGap = list.findIndex((s) => s.missing.length > 0);
  assert.ok(firstGap > 0);
  assert.ok(list.slice(firstGap).every((s) => s.missing.length > 0));
  const rank = (p: Preferences, id: string) => engine.suggest(pantry, p).findIndex((s) => s.recipe.id === id);
  assert.ok(rank(withPrefs({ cuisines: ['Middle Eastern'] }), 'shakshuka') < rank(withPrefs({ cuisines: ['Italian'] }), 'shakshuka'));
  assert.ok(engine.suggest(pantry, withPrefs({ maxMinutes: 20 })).every((s) => s.recipe.minutes <= 20));
  assert.deepEqual(engine.suggest([], prefs), []);
});

test('overrides win over the automatic choice and can be undone', () => {
  const pantry = ['pasta', 'mushroom', 'cream', 'yogurt', 'garlic', 'butter', 'parmesan'];
  const yog = line(engine.resolve(get('mushroom-pasta'), pantry, prefs, { overrides: { cream: 'cream>yogurt@sauce,finish' } }), 'cream');
  assert.equal(yog.status, 'swapped');
  assert.equal(yog.amounts[0]!.id, 'yogurt');
  assert.equal(line(engine.resolve(get('mushroom-pasta'), pantry, prefs, { overrides: { cream: 'original' } }), 'cream').status, 'have');
});

test('amounts scale and stay measurable', () => {
  const r = engine.resolve(get('pancakes'), ['egg'], prefs, { servings: 4 });
  assert.equal(line(r, 'egg').amounts[0]!.qty, 2);
  assert.equal(formatQty(0.5), '1/2');
  assert.equal(formatQty(1.5), '1 1/2');
  assert.equal(formatQty(0.95), '1');
  assert.equal(formatQty(133, 'g', false), '130');
  assert.equal(formatAmount({ qty: 0.25, unit: 'tbsp' }), '3/4 tsp');
  assert.equal(formatAmount({ qty: 2, unit: 'clove' }), '2 cloves');
});

test('no unresolved markup or doubled words in any recipe, under any single swap', () => {
  for (const r of catalog.recipes) for (const l of r.lines) {
    for (const s of ['original', ...catalog.substitutions.filter((x) => x.for === l.id).map((x) => x.id)]) {
      for (const pantry of [[], r.lines.map((x) => x.id)]) {
        for (const st of engine.steps(engine.resolve(r, pantry, prefs, { overrides: { [l.id]: s } }))) {
          assert.doesNotMatch(st.text, /[{}[\]|]|undefined|NaN|\.\.|\b(the|and) \1\b/, `${r.id}/${s}: ${st.text}`);
          assert.ok(st.text.length > 0, `${r.id}: empty step`);
        }
      }
    }
  }
});

test('ranking 5,000 recipes stays fast enough to run on every tap', () => {
  const big = createEngine({ ...catalog, recipes: Array.from({ length: 5000 }, (_, i) => ({ ...catalog.recipes[i % catalog.recipes.length]!, id: `r${i}` })) });
  const t = performance.now();
  big.suggest(['egg', 'onion', 'garlic', 'pasta', 'tomato', 'rice'], prefs);
  const ms = performance.now() - t;
  assert.ok(ms < 1000, `${ms} ms`);
});
