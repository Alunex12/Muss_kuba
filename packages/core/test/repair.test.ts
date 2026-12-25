import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestReading, bundledCatalog, createEngine, defaultPreferences, draftLines, readScore, repairText, scanRecipes, straighten } from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const lines = (text: string) => scanRecipes(repairText(text).text, bundledCatalog.ingredients).flatMap((s) => draftLines(s.draft, engine)).map((l) => `${+l.qty.toFixed(2)} ${l.unit} ${l.ingredient.id}`);

test('a badly read salad gives the same recipe as a clean one', () => {
  const clean = `SO GOOD!\nMEDITERRANEAN CUCUMBER SALAD\nINGREDIENTS:\n• 3 cups diced cucumber\n• 1 pint cherry tomatoes, halved\n• 1/3 cup red onion, diced\n• 1/3 cup chopped parsley\n• Juice of 1 lemon\n• 2 tbsp olive oil\n• Salt & pepper to taste\nMUST TRY!`;
  const read = `SO GOOD!\nMEDITERRANEAN CUCUMBER SALAD\nINGREDlENTS:\n· 3 cups diced cucurnber\n· l pint cherry tornatoes, halved\n. 1/3 cup red onlon, diced\n· 13 cup chopped parsiey\nJuice of l lernon\n· 2 tbsp oIive oil\n· SaIt & pepper to taste\nMUST TRY!`;
  assert.deepEqual(lines(read), lines(clean));
  assert.equal(lines(clean).length, 8);
  assert.deepEqual(repairText(read).unsure, ['1/3 cup chopped parsley']);
});

test('misread weights and fractions are put back, and marked for checking', () => {
  const { text, unsure } = repairText('2009 flour\n509 butter\n12 tsp salt\n112 cups water\n% cup mi1k\nCook for l0 rninutes');
  assert.deepEqual(text.split('\n'), ['200 g flour', '50 g butter', '1/2 tsp salt', '1 1/2 cups water', '½ cup milk', 'Cook for 10 minutes']);
  assert.equal(unsure.length, 5);
});

test('clean recipes are never changed', () => {
  for (const r of bundledCatalog.recipes) {
    const at = engine.resolve(r, [], defaultPreferences);
    for (const s of engine.steps(at)) assert.equal(repairText(s.text).text, s.text.trim(), r.id);
  }
  for (const i of bundledCatalog.ingredients) for (const n of [i.name, i.one, i.many]) assert.equal(repairText(`200 g ${n}`).text, `200 g ${n}`);
});

test('two readings of one picture are combined line by line', () => {
  const small = ['Lemon rice', '200 g rlce', '1 lemon', '2 tbsp olive oil'];
  const large = ['Lem0n rlce', '200 g rice', '2 tbsp ollve oil', '1 tsp salt'];
  assert.deepEqual(bestReading(small, large), ['Lemon rice', '200 g rice', '1 lemon', '2 tbsp olive oil', '1 tsp salt']);
  assert.ok(readScore(small) > readScore(['nowej', 'aoiu 6 00z']));
});

test('a photo taken at an angle is straightened', () => {
  const slope = 0.12;
  const row = (text: string, y: number) => ({ text, x: 0, y, w: 400, h: 70, words: [0, 150, 300].map((x) => ({ x, y: y + x * slope, w: 80, h: 22 })) });
  const flat = straighten([row('a b c', 0), row('d e f', 40), row('g h i', 80)]);
  assert.ok(flat.every((l) => Math.abs(l.h - 22) < 1));
  assert.ok(flat[1]!.y - flat[0]!.y > 30);
});

test('ordinary words that look like cooking words are left alone', () => {
  const t = 'Mix till tight, then see that the sides set. Say no more than a row, and lost loaves heal.';
  assert.equal(repairText(t).text, t);
});

test('specks of the photo at line ends are dropped, and a slogan is not the name', () => {
  assert.deepEqual(repairText('1/3 cup red onion, diced e = ;\nJuice of 1lemon G { eu\n2 tbsp olive oil == (\nSalt & pepper to taste 4 0 ike\n200 g flour (sifted)').text.split('\n'),
    ['1/3 cup red onion, diced', 'Juice of 1 lemon', '2 tbsp olive oil', 'Salt & pepper to taste', '200 g flour (sifted)']);
  const [one] = scanRecipes('SIMPLE & FRESH\nCUCUMBER TOMATO SALAD\nIngredients\n2 cucumbers\n3 tomatoes', bundledCatalog.ingredients);
  assert.equal(one!.draft.title, 'Cucumber tomato salad');
});
