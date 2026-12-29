import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, buildRecipe, bundledCatalog, createEngine, defaultPreferences as prefs, emptyDraft, starters, type About, type Context, type Reply } from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const pantry = ['egg', 'onion', 'garlic', 'bell_pepper', 'canned_tomatoes', 'cumin', 'paprika', 'pasta', 'mushroom', 'yogurt', 'butter', 'cheddar', 'rice', 'lemon', 'flour', 'milk', 'baking_powder', 'sugar', 'stock'];
/** Asks one question after another, like a person would, and returns every reply. */
const talk = (questions: string[], more: Partial<Context> = {}): Reply[] => {
  let about: About | undefined;
  return questions.map((q) => { const r = answer(q, { engine, pantry, prefs, ...(about ? { about } : {}), ...more }); about = r.about; return r; });
};
const one = (q: string, more: Partial<Context> = {}) => talk([q], more)[0]!;
const ids = (r: Reply) => (r.dishes ?? []).map((d) => d.id);

test('suggests dishes, and says when one needs a swap or something missing', () => {
  assert.equal(ids(one('What can I cook?')).length, 3);
  const vegan = one('vegan dinner ideas');
  for (const id of ids(vegan)) assert.equal(engine.resolve(engine.recipe(id)!, pantry, { ...prefs, diets: ['vegan'] }).blocked, false);
  assert.ok(ids(one('what can I cook with chiken')).every((id) => /chicken|shrimp/.test(id)));
  for (const id of ids(one('Something under 20 minutes'))) assert.ok(engine.recipe(id)!.minutes <= 20);
  const [first, second] = talk(['What can I cook?', 'something else']);
  assert.equal(ids(first!).some((id) => ids(second!).includes(id)), false);
  assert.ok(ids(one('que puis-je cuisiner avec des œufs')).includes('shakshuka'));
  assert.equal(one('what can I cook', { pantry: [] }).act?.kind, 'open');
});

test('keeps track of the dish it is talking about', () => {
  const [, six, cumin, step1, step2] = talk(['how do i make shakshuka', 'for 6 people', 'how much cumin', 'next step', 'next step']);
  assert.match(six!.text, /for 6:\n• 12 eggs/);
  assert.match(cumin!.text, /1 tbsp ground cumin/);
  assert.match(step1!.text, /^Step 1 of 6\. .*3 onions/);
  assert.match(step2!.text, /^Step 2 of 6/);
  assert.match(one('next', { recipeId: 'pancakes', step: 1 }).text, /^Step 3 of/);
  assert.match(one('no milk', { recipeId: 'pancakes', servings: 2 }).text, /milk in Fluffy pancakes:\n• Yogurt/);
});

test('finds a dish by part of its name, but not by a food in it', () => {
  assert.equal(one('kofta').about.recipeId, 'kofta');
  assert.equal(one('what is in the fried rice').about.recipeId, 'fried-rice');
  assert.match(one('how many eggs in pancakes for 5').text, /pancakes for 5: 2 1\/2 eggs/);
  assert.match(one('is peanut butter nut free').text, /^No, peanut butter is/);
});

test('never answers with the wrong dish when it has none', () => {
  const [, pork] = talk(['chicken recipes', 'how do i cook pork']);
  assert.doesNotMatch(pork!.text, /chicken/i);
  const [, lasagna] = talk(['chicken recipes', 'how do I make lasagna']);
  assert.match(lasagna!.text, /don’t have a recipe/);
  const [, dinner] = talk(['how do i make shakshuka', 'dinner for 6']);
  assert.ok(ids(dinner!).length > 1);
  for (const q of ['what is the capital of France', 'write a poem', 'aaaaaaaa']) assert.match(one(q).text, /didn’t get that/);
});

test('converts units, using the weight of the ingredient', () => {
  assert.match(one('200 g flour in cups').text, /1 1\/2 cups/);
  assert.match(one('how many ml in a cup').text, /240 ml/);
  assert.match(one('180c in f').text, /350 °F/);
  assert.match(one('350 f in celsius').text, /180 °C/);
  assert.match(one('one cup in grams').text, /depends on the ingredient/);
});

test('food safety: known temperatures yes, judgment calls no', () => {
  assert.match(one('how do I know chicken is done').text, /74 °C/);
  for (const q of ['can I eat this chicken past its date', 'is this rice still ok it smells odd', 'can I eat tuna while pregnant']) assert.match(one(q).text, /can’t judge/);
  assert.match(one('I am allergic to nuts').text, /read labels/);
});

test('halal and diet questions don’t promise more than is known', () => {
  assert.match(one('is one-pot chicken and rice halal').text, /depends on where you buy/);
  assert.match(one('is shakshuka vegan').text, /^No.*eggs/);
  const { recipe, ingredients } = buildRecipe({ ...emptyDraft, title: 'Koshari', ingredients: '200 g rice\n1 tbsp mystery sauce', steps: 'Boil the rice for 12 minutes.' }, engine, 'own_k');
  const mine = createEngine({ ...bundledCatalog, ingredients: [...bundledCatalog.ingredients, ...ingredients], recipes: [...bundledCatalog.recipes, recipe] });
  assert.match(one('is koshari vegan', { engine: mine }).text, /can’t check mystery sauce/);
  assert.equal(ids(one('vegan rice dishes', { engine: mine })).includes('own_k'), false);
});

test('changes the kitchen only through a button', () => {
  assert.deepEqual(one('I have salmon and honey').act, { kind: 'pantry', label: 'Add salmon fillets and honey', add: ['salmon', 'honey'] });
  assert.match(one('I have eggs').text, /already/);
});

test('explains the app, and every offered question gets a real answer', () => {
  assert.match(one('how do I import from instagram').text, /screenshot/);
  assert.match(one('dark mode').text, /Preferences/);
  assert.match(one('are you chatgpt').text, /not an AI/);
  const seen = new Set<string>();
  const queue: { q: string; about?: About }[] = starters.map((q) => ({ q }));
  while (queue.length && seen.size < 60) {
    const { q, about } = queue.shift()!;
    if (seen.has(q)) continue;
    seen.add(q);
    const r = answer(q, { engine, pantry, prefs, ...(about ? { about } : {}) });
    assert.doesNotMatch(r.text, /didn’t get that|undefined|NaN/, q);
    queue.push(...(r.ask ?? []).map((x) => ({ q: x, about: r.about })));
  }
});
