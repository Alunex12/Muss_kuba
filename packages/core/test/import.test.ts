import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRecipe, bundledCatalog as catalog, createEngine, defaultPreferences as prefs, draftFromText, draftLines, draftProblem, emptyDraft, matchIngredient, minutesIn, parseLine } from '../src/index.ts';

const engine = createEngine(catalog);
const p = (t: string) => { const x = parseLine(t)!; return [Math.round(x.qty * 100) / 100, x.unit, x.name]; };
const m = (t: string) => matchIngredient(catalog.ingredients, t)?.id;

test('reads amounts the way recipes write them', () => {
  assert.deepEqual(p('1 1/2 cups flour, sifted'), [360, 'ml', 'flour']);
  assert.deepEqual(p('- 200g chicken thighs (boneless)'), [200, 'g', 'chicken thighs']);
  assert.deepEqual(p('½ tsp salt'), [0.5, 'tsp', 'salt']);
  assert.deepEqual(p('1½ tbsp oil'), [1.5, 'tbsp', 'oil']);
  assert.deepEqual(p('2-3 garlic cloves'), [3, 'clove', 'garlic']);
  assert.deepEqual(p('2 onions'), [2, 'pcs', 'onions']);
  assert.deepEqual(p('1 can of tomatoes'), [1, 'can', 'tomatoes']);
  assert.deepEqual(p('2 cuillères à soupe d’huile'), [2, 'tbsp', 'huile']);
  assert.deepEqual(p('1,5 kg pommes de terre'), [1500, 'g', 'pommes de terre']);
  assert.deepEqual(p('Salt, to taste'), [0, 'pcs', 'Salt']);
  assert.deepEqual(p('3 leeks'), [3, 'pcs', 'leeks']);
  assert.equal(parseLine('---'), null);
});

test('matches only when the words mean the same ingredient', () => {
  assert.equal(m('chicken thighs'), 'chicken');
  assert.equal(m('large eggs'), 'egg');
  assert.equal(m('Fresh basil leaves'), 'basil');
  assert.equal(m('red onion'), 'onion');
  for (const other of ['almond milk', 'peanut oil', 'chicken stock', 'flour tortillas', 'rice vinegar', 'cheese', 'broth', 'smoked salmon']) assert.equal(m(other), undefined, other);
});

test('finds times', () => {
  assert.equal(minutesIn('Bake for 1 hour 20 minutes'), 80);
  assert.equal(minutesIn('Fry 8 to 10 minutes'), 8);
  assert.equal(minutesIn('Add 2 eggs'), undefined);
});

const pasted = `Gochujang chicken
Serves 4
Total time: 35 minutes
Ingredients
400 g chicken thighs
2 tbsp gochujang
1 onion
Salt
Method
1. Chop the onion. Rub the chicken with gochujang and salt.
2. Fry the chicken thighs for 12 minutes.`;

test('pasted text becomes a recipe that swaps and scales', () => {
  const draft = draftFromText(pasted);
  assert.equal(draft.title, 'Gochujang chicken');
  assert.equal(draft.servings, '4');
  assert.equal(draft.minutes, '35');
  assert.equal(draftProblem(draft, engine), null);
  const own = buildRecipe(draft, engine, 'own_1');
  assert.deepEqual(own.ingredients.map((i) => i.name), ['Gochujang']);
  const mine = createEngine({ ...catalog, ingredients: [...catalog.ingredients, ...own.ingredients], recipes: [...catalog.recipes, own.recipe] });

  const plain = mine.steps(mine.resolve(own.recipe, ['chicken', 'my_gochujang', 'onion'], prefs));
  assert.equal(plain[0]!.text, 'Chop the onion. Rub the chicken with gochujang and salt.');
  assert.deepEqual(plain[0]!.uses.map((u) => u.id), ['onion', 'chicken', 'my_gochujang', 'salt']);
  assert.equal(plain[1]!.minutes, 12);
  const tofu = mine.steps(mine.resolve(own.recipe, ['tofu', 'my_gochujang', 'onion'], prefs, { servings: 2 }));
  assert.equal(tofu[1]!.text, 'Fry the firm tofu for 12 minutes.');
  assert.equal(tofu[0]!.uses[1]!.qty, 200);
  assert.ok(mine.suggest(['chicken', 'onion', 'my_gochujang'], prefs).some((s) => s.recipe.id === 'own_1'));
});

test('no swap that would convert an unfamiliar unit', () => {
  const own = buildRecipe({ ...emptyDraft, title: 'x', ingredients: '2 chicken breasts\n1 onion', steps: 'Cook.' }, engine, 'own_2');
  const r = engine.resolve(own.recipe, [], prefs);
  assert.ok(!r.lines[0]!.options.some((o) => o.sub.use.some((u) => u.id === 'chickpeas')));
  assert.ok(r.lines[1]!.options.some((o) => o.sub.use[0]!.id === 'leek'));
});

test('pork and alcohol are recognized even when typed by hand', () => {
  const traits = (t: string) => draftLines({ ...emptyDraft, ingredients: t }, engine)[0]!.ingredient.traits;
  assert.ok(traits('100 g bacon').includes('pork'));
  assert.ok(traits('100 ml red wine').includes('alcohol'));
  assert.ok(!traits('1 tbsp red wine vinegar').includes('alcohol'));
  assert.ok(!traits('200 ml almond milk').includes('dairy'));
});

test('odd input never produces broken markup', () => {
  const own = buildRecipe({ ...emptyDraft, title: 'x', ingredients: '1 {onion}\n1 onion\n2 [eggs]', steps: '1. Fry {onion} and [eggs|x]' }, engine, 'own_3');
  assert.equal(own.recipe.lines.length, 2);
  assert.doesNotMatch(engine.steps(engine.resolve(own.recipe, [], prefs))[0]!.text, /[{}[\]|]/);
});

const merged = (text: string) => draftLines({ ...emptyDraft, ingredients: text }, engine).map((l) => `${Math.round(l.qty * 100) / 100} ${l.unit} ${l.ingredient.id}${l.left ? ` left: ${l.left.join()}` : ''}`);
test('one ingredient written several ways becomes one line, with nothing lost', () => {
  assert.deepEqual(merged('1 chopped onion\n1 whole onion\n2 onions, sliced\n1 oignon émincé'), ['5 pcs onion']);
  assert.deepEqual(merged('200 g tomatoes\n2 diced tomatoes'), ['440 g tomato']);
  assert.deepEqual(merged('1 tbsp olive oil\n2 tsp olive oil\noil for frying'), ['5 tsp oil']);
  assert.deepEqual(merged('2 cloves garlic\n1 tsp garlic'), ['3 clove garlic']);
  assert.deepEqual(merged('1 tbsp harissa\n2 tbsp harissa paste'), ['3 tbsp harissa']);
  assert.deepEqual(merged('chopped walnuts\n50 g walnuts'), ['50 g walnuts']);
  assert.deepEqual(merged('2 green onions\n1 scallion, chopped'), ['3 pcs spring_onion']);
});
test('parts of the same lemon or egg overlap, whole ones add up', () => {
  assert.deepEqual(merged('zest of 1 lemon\njuice of 1 lemon'), ['1 pcs lemon']);
  assert.deepEqual(merged('juice of 2 lemons\nzest of 1 lemon'), ['2 pcs lemon']);
  assert.deepEqual(merged('2 eggs, separated\n1 egg yolk'), ['3 pcs egg']);
});
test('different foods stay apart, and amounts that can’t be added are reported', () => {
  assert.deepEqual(merged('1 red onion\n1 spring onion'), ['1 pcs onion', '1 pcs spring_onion']);
  assert.deepEqual(merged('1 red pepper\n1 tsp pepper'), ['1 pcs bell_pepper', '1 tsp pepper']);
  assert.deepEqual(merged('1 tsp ground coriander\n1 handful coriander'), ['1 tsp ground_coriander', '1 handful cilantro']);
  assert.deepEqual(merged('2 tomatoes\nsun-dried tomatoes\n1 can tomatoes'), ['2 pcs tomato', '0 pcs my_sun_dried_tomato', '1 can canned_tomatoes']);
  assert.deepEqual(merged('1 slice butter\n20 g butter'), ['1 slice butter left: 20 g butter']);
});

test('"each" gives every seasoning its amount, and cooking oil is oil', () => {
  assert.deepEqual(merged('1 tsp each salt, garlic powder, onion powder, paprika & Italian seasoning').map((l) => l.split(' ').slice(0, 2).join(' ')), Array(5).fill('1 tsp'));
  assert.deepEqual(merged('1 tsp olive oil\n1 tbsp oil for cooking'), ['4 tsp oil']);
  assert.deepEqual(merged('1½ lbs sirloin tip steak, cubed'), ['680.4 g steak']);
});
