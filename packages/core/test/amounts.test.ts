import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, bundledCatalog as catalog, createEngine, defaultPreferences as prefs, dishStatus, draftLines, emptyDraft, formatAmount, isBaking, plainFractions, buildRecipe, searchRecipes, shownName, type Unit } from '../src/index.ts';

const engine = createEngine(catalog);
const all = catalog.ingredients.map((i) => i.id);
const at = (id: string, servings: number, pantry = all) => engine.resolve(engine.recipe(id)!, pantry, prefs, { servings });

test('scaled amounts are ones a kitchen can measure', () => {
  const show = (qty: number, unit: Unit = 'pcs') => formatAmount({ qty, unit });
  assert.deepEqual([show(2 / 3), show(1 / 3), show(4 / 3), show(0.25), show(5.4), show(0.05)], ['1/2', '1/4', '1 1/2', '1/4', '5', '1/4']);
  assert.deepEqual([show(4 / 3, 'tsp'), show(2 / 3, 'tsp'), show(0.1, 'tsp'), show(2.9, 'tsp'), show(2 / 3, 'tbsp')], ['1 1/2 tsp', '3/4 tsp', '1/4 tsp', '3 tsp', '2 tsp']);
  assert.deepEqual([show(1.33, 'clove'), show(0.4, 'clove'), show(4.5, 'clove')], ['1 clove', '1 clove', '5 cloves']);
  for (const r of catalog.recipes.filter((x) => !isBaking(x))) for (let n = 1; n <= 12; n += 1) for (const l of at(r.id, n).lines) for (const a of l.amounts) assert.doesNotMatch(formatAmount(a), /\/[38]/, `${r.id} for ${n}: ${a.id}`);
});

test('baking keeps its proportions at every size', () => {
  const baking = catalog.recipes.filter(isBaking).map((r) => r.id);
  for (const id of ['pancakes', 'banana-bread', 'chocolate-cookies', 'brownies', 'margherita']) assert.ok(baking.includes(id), id);
  for (const id of ['chicken-rice', 'shakshuka', 'mac-and-cheese', 'omelette']) assert.ok(!baking.includes(id), id);
  const value = (t: string) => { const m = /^(?:(\d+)(?: (\d)\/(\d))?|(\d)\/(\d))/.exec(t)!; return m[4] ? +m[4] / +m[5]! : +m[1]! + (m[2] ? +m[2] / +m[3]! : 0); };
  for (const id of baking) { const r = engine.recipe(id)!; for (const n of [1, 3, 5, 7]) for (const l of at(id, n).lines) for (const a of l.amounts) if (a.unit === 'g' || a.unit === 'ml') if (a.qty >= 20) assert.ok(Math.abs(value(formatAmount(a)) / a.qty - 1) < 0.03, `${id} for ${n}: ${formatAmount(a)} of ${a.qty}`); assert.ok(r); }
});

test('a recipe at its own size shows what was written', () => {
  const made = buildRecipe({ ...emptyDraft, title: 'Mine', servings: '2', ingredients: '1/3 onion\n113 g pasta\n2/3 tsp salt', steps: 'Mix.' }, engine, 'own_1').recipe;
  const amounts = (servings: number) => engine.resolve(made, all, prefs, { servings }).lines.map((l) => formatAmount(l.amounts[0]!));
  assert.deepEqual(amounts(2), ['1/3', '113 g', '2/3 tsp']);
  assert.deepEqual(amounts(4), ['1/2', '230 g', '1 1/2 tsp']);
});

test('fractions are written one way, and no recipe text shows any other', () => {
  assert.equal(plainFractions('Add ½ cup, 1½ tbsp and 2 ⅓ tsp'), 'Add 1/2 cup, 1 1/2 tbsp and 2 1/3 tsp');
  for (const r of catalog.recipes) for (const n of [1, 3]) for (const s of engine.steps(at(r.id, n, []))) assert.doesNotMatch([s.text, ...s.notes, ...(s.tasks ?? [])].join(' '), /[¼½¾⅓⅔⅛]/, r.id);
});

test('a new ingredient keeps its spelling, accents and capitals, and is still matched without them', () => {
  assert.deepEqual(['cacahuètes', 'Nutella', 'chopped Pimientos', 'crème de marrons fondue', 'Nuoc Mâm', 'MYSTERY SAUCE'].map(shownName), ['cacahuètes', 'Nutella', 'Pimientos', 'crème de marrons', 'Nuoc Mâm', 'mystery sauce']);
  const one = (t: string) => draftLines({ ...emptyDraft, ingredients: t }, engine)[0]!.ingredient;
  assert.deepEqual([one('100 g cacahuètes').many, one('2 tbsp Nutella').many], ['cacahuètes', 'Nutella']);
  assert.ok(one('100 g cacahuètes').traits.includes('nuts'));
  assert.equal(one('100 g Cacahuètes').id, one('100 g cacahuetes').id);
  assert.equal(one('2 Oignons').id, 'onion');
});

test('a replaced main ingredient is named first', () => {
  const p = engine.resolve(engine.recipe('garlic-shrimp')!, ['chicken', 'garlic', 'rice', 'oil'], prefs);
  assert.match(dishStatus(p, engine).text, /^Chicken instead of shrimp.*\. Needs vegetable stock and lemons\.$/);
  assert.equal(dishStatus(engine.resolve(engine.recipe('garlic-shrimp')!, all, prefs), engine).text, 'You have everything');
  for (const r of catalog.recipes) for (const pantry of [['chicken', 'rice', 'tofu', 'onion', 'garlic', 'oil'], ['beans', 'pasta', 'yogurt', 'white_fish']]) {
    const d = engine.resolve(r, pantry, prefs);
    const main = d.lines.find((l) => l.sub && l.amounts.length && l.line.role === 'core');
    if (!d.blocked && main) assert.match(dishStatus(d, engine).text.toLowerCase(), new RegExp(`^${engine.ingredient(main.amounts[0]!.id).many.toLowerCase()}.* instead of ${engine.ingredient(main.line.id).many}`), r.id);
  }
});

test('egg times go by how they are cooked, and it asks when that isn’t said', () => {
  const ask = (q: string, about?: object) => answer(q, { engine, pantry: all, prefs, ...(about ? { about } : {}) });
  for (const q of ['how long do I boil an egg', 'how to boil eggs', 'how many minutes for a soft boiled egg', 'combien de temps pour des œufs durs']) { assert.match(ask(q).text, /6 minutes.*\n.*8 minutes\n.*10 to 12 minutes/, q); assert.doesNotMatch(ask(q).text, /breaking/); }
  assert.match(ask('how long do scrambled eggs take').text, /about 2 minutes/);
  assert.match(ask('how long do I fry an egg').text, /about 4 minutes/);
  assert.match(ask('how long to poach an egg').text, /6 minutes/);
  const open = ask('how long do eggs take');
  assert.match(open.text, /How do you want to cook them/);
  for (const q of open.ask!) assert.match(ask(q, open.about).text, /minutes/, q);
  assert.match(ask('boiled', open.about).text, /10 to 12/);
  assert.match(ask('how long does rice take').text, /15 minutes/);
});

test('recipe search finds dishes by name, ingredient, cuisine and French words', () => {
  const find = (q: string, p = prefs, pantry: string[] = []) => searchRecipes(q, engine, pantry, p);
  const ids = (q: string) => find(q).found.map((d) => d.recipe.id);
  assert.equal(ids('shakshuka')[0], 'shakshuka');
  assert.equal(ids('Fish tacos')[0], 'fish-tacos');
  assert.ok(ids('mexican').length > 1 && find('mexican').found.every((d) => d.recipe.cuisine === 'Mexican'));
  assert.ok(ids('poulet').includes('chicken-rice') && ids('chicken').includes('butter-chicken'));
  assert.ok(ids('riz').includes('chicken-rice'));
  assert.ok(find('chicken italian').found.every((d) => d.recipe.cuisine === 'Italian' || /chicken/i.test(d.recipe.title)));
  assert.deepEqual(find('xyzzy'), { found: [], hidden: 0 });
  assert.deepEqual(find('   '), { found: [], hidden: 0 });
  // Starts while typing, and shows dishes however much is missing.
  assert.ok(ids('shak').includes('shakshuka'));
  assert.ok(find('chicken').found.some((d) => d.missing.length > 3));
});

test('recipe search never shows what someone can’t eat, and says how many it left out', () => {
  const p = { ...prefs, avoidGroups: ['sesame' as const, 'nuts' as const] };
  assert.deepEqual(searchRecipes('hummus', engine, all, p), { found: [], hidden: 1 });
  for (const q of ['salad', 'chicken', 'noodles', 'middle eastern']) for (const d of searchRecipes(q, engine, all, p).found) assert.ok(!d.lines.some((l) => l.amounts.some((a) => engine.ingredient(a.id).traits.some((t) => t === 'sesame' || t === 'nuts'))), d.recipe.id);
});
