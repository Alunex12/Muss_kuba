import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, bundledCatalog, createEngine, draftLines, emptyDraft, fillFromSteps, formatAmount, layout, readGrid, repairText, scanRecipes, splitWide, withPrep, type HowMany, type TextLine } from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const known = bundledCatalog.ingredients;
/** A picture with five salads: the text as a reader returned it, spaces and brackets missed included. */
const salads: TextLine[] = ([["BUILDYOUR", 129, 25, 496, 69], ["CUCUMBER SALAD", 48, 106, 662, 74], ["Garlic", 489, 299, 46, 24], ["Soy sauce", 181, 301, 71, 19], ["Chili oil", 387, 301, 55, 20], ["Cucumber", 49, 302, 71, 19], ["Sesame oil", 279, 302, 76, 19], ["Asiancucumber", 595, 297, 123, 22], ["(i tbsp)", 188, 318, 58, 24], ["(1 tsp)", 390, 319, 48, 22], ["(1 sliced)", 52, 320, 65, 20], ["(1 tsp)", 292, 320, 49, 21], ["(1 clovecrushed)", 462, 320, 107, 20], ["salad", 635, 318, 42, 18], ["Smoked", 186, 446, 61, 21], ["Cucumber", 49, 448, 71, 20], ["Cream", 390, 448, 48, 18], ["Onion", 294, 449, 45, 18], ["Bagel", 487, 445, 45, 24], ["Everything bagel", 591, 452, 128, 23], ["(1 oz)", 294, 466, 45, 22], ["(1 sliced)", 51, 467, 66, 20], ["salmon", 190, 467, 53, 17], ["cheese", 389, 466, 50, 18], ["spice", 489, 467, 41, 18], ["(1 oz)", 194, 483, 45, 20], ["(1 tbsp)", 385, 483, 55, 20], ["(1 tbsp)", 481, 483, 55, 20], ["cucumbersalad", 598, 476, 119, 16], ["Cucumber", 48, 602, 72, 21], ["Tuna", 190, 603, 38, 19], ["Scallions", 381, 600, 66, 23], ["Spicymayo", 275, 604, 82, 20], ["Sesame", 485, 603, 55, 18], ["Spicytuna", 613, 607, 81, 20], ["(1 oz)", 186, 621, 44, 22], ["(1 sliced)", 51, 622, 66, 21], ["(1 tbsp)", 287, 622, 57, 21], ["(1 tbsp)", 383, 620, 58, 23], ["(1 tsp)", 487, 622, 49, 21], ["cucumbersalad", 598, 629, 119, 16], ["Greek yogurt", 166, 749, 92, 24], ["Onion", 288, 750, 46, 21], ["Cucumber", 48, 751, 72, 19], ["Dill", 398, 750, 28, 19], ["Garlic", 489, 752, 44, 17], ["Creamy", 624, 752, 62, 24], ["(1 tbsp)", 182, 767, 58, 24], ["(1 oz)", 288, 768, 45, 21], ["(1 tbsp)", 381, 766, 59, 24], ["(1 sliced)", 51, 769, 66, 20], ["(1 tsp)", 486, 768, 48, 22], ["cucumber salad", 597, 773, 117, 22], ["Peanut butter", 160, 897, 98, 22], ["Soy sauce", 278, 899, 71, 20], ["Cucumber", 49, 900, 69, 17], ["Sesameoil", 376, 899, 73, 19], ["Garlic", 491, 896, 48, 23], ["PB cucumber", 605, 901, 102, 24], ["(1 tbsp)", 177, 915, 58, 25], ["(1 sliced)", 52, 917, 64, 20], ["(1 tbsp)", 284, 915, 59, 24], ["(1 tsp)", 389, 918, 48, 20], ["(1 clove", 486, 917, 58, 20], ["salad", 633, 920, 46, 24], ["crushed)", 484, 935, 62, 20]] as [string, number, number, number, number][]).map(([text, x, y, w, h]) => ({ text, x, y, w, h }));
const found = (lines: TextLine[], how: HowMany = 'auto') => scanRecipes(repairText(layout(lines).join('\n')).text, known, how);
const list = (ingredients: string) => draftLines({ ...emptyDraft, ingredients }, engine).map((l) => `${+l.qty.toFixed(1)} ${l.unit} ${l.ingredient.id}`);

test('a grid of photos with five salads becomes five recipes', () => {
  const all = found(salads);
  assert.deepEqual(all.map((s) => s.draft.title), ['Asian cucumber salad', 'Everything bagel cucumber salad', 'Spicy tuna cucumber salad', 'Creamy cucumber salad', 'PB cucumber salad']);
  assert.deepEqual(list(all[0]!.draft.ingredients), ['1 pcs cucumber', '1 tbsp soy_sauce', '1 tsp sesame_oil', '1 tsp chili_oil', '1 clove garlic']);
  assert.deepEqual(list(all[1]!.draft.ingredients), ['1 pcs cucumber', '28.3 g smoked_salmon', '28.3 g onion', '1 tbsp cream_cheese', '1 tbsp bagel_seasoning'].map((x) => x.replace('28.3', '28.4')));
  assert.equal(withPrep(all[4]!.draft, engine).steps, 'Slice the cucumber.\nCrush the garlic.\nMix everything together.');
  assert.equal(found(salads, 'one').length, 1);
});

test('a grid with one dish stays one recipe, and names on top of columns work too', () => {
  const at = (text: string, x: number, y: number): TextLine => ({ text, x: x - text.length * 5, y, w: text.length * 10, h: 20 });
  const one = found([at('Fried rice', 300, 20), at('Rice', 100, 200), at('(200 g)', 100, 222), at('Eggs', 300, 200), at('(2)', 300, 222), at('Peas', 500, 200), at('(100 g)', 500, 222), at('Soy sauce', 100, 400), at('(2 tbsp)', 100, 422), at('Carrot', 300, 400), at('(1 diced)', 300, 422), at('Oil', 500, 400), at('(1 tbsp)', 500, 422), at('Fry the rice and vegetables for 5 minutes, then stir in the eggs.', 330, 520)]);
  assert.equal(one.length, 1);
  assert.equal(one[0]!.draft.title, 'Fried rice');
  assert.equal(one[0]!.draft.ingredients.split('\n').length, 6);
  assert.match(one[0]!.draft.steps, /^Fry the rice/);
  const columns = found(['Tahini sauce', 'Yogurt dip'].flatMap((t, i) => [at(t, 150 + i * 300, 100), ...[['Lemon', '(1)'], ['Garlic', '(1 clove)'], [i ? 'Yogurt' : 'Tahini', '(100 g)']].flatMap(([n, a], k) => [at(n!, 150 + i * 300, 200 + k * 100), at(a!, 150 + i * 300, 222 + k * 100)])]));
  assert.deepEqual(columns.map((s) => s.draft.title), ['Tahini sauce', 'Yogurt dip']);
});

test('ordinary pages are not taken for a grid', () => {
  const page = ['Lemon rice', 'Ingredients', '200 g rice', '1 lemon', '2 tbsp olive oil', 'Method', 'Boil the rice for 10 minutes.'].map((text, i) => ({ text, x: 40, y: 40 + i * 40, w: text.length * 10, h: 22 }));
  assert.equal(readGrid(page), null);
  assert.deepEqual(layout(page), arrange(page));
  const parts = ['Soy', 'sauce', 'Garlic'].map((text, i) => ({ text, x: [0, 40, 200][i]!, y: 0, w: 35, h: 20 }));
  assert.deepEqual(splitWide([{ text: 'Soy sauce Garlic', x: 0, y: 0, w: 235, h: 20, parts }]).map((l) => l.text), ['Soy sauce', 'Garlic']);
});

test('the person decides: one recipe, or several', () => {
  const text = 'Green bowl\n1 cucumber\n1 avocado\n\nWarm bowl\n200 g rice\n2 carrots\nBoil the rice for 10 minutes.';
  assert.deepEqual(scanRecipes(text, known, 'several').map((s) => s.draft.title), ['Green bowl', 'Warm bowl']);
  assert.equal(scanRecipes(text, known, 'one').length, 1);
});

test('foods named in the steps go into the ingredients, with their amounts', () => {
  const fill = (steps: string, ingredients = '', skip: string[] = []) => fillFromSteps({ ...emptyDraft, steps, ingredients }, engine, skip).added.map((a) => a.line);
  assert.deepEqual(fill('Slice the cucumber. Stir in 2 tbsp soy sauce, 1 tsp of sesame oil and 3 cloves garlic.').sort(), ['1 tsp sesame oil', '2 tbsp soy sauce', '3 cloves garlic', 'cucumber']);
  assert.deepEqual(fill('Fold in the cream cheese.'), ['cream cheese']);
  assert.deepEqual(fill('Butter the tin and flour the board. Cream the sugar.', '1 tbsp sugar'), []);
  assert.deepEqual(fill('Fry the onion.', '1 onion'), []);
  assert.deepEqual(fill('Fry the onion in oil.', '', ['oil', 'onion']), []);
  assert.deepEqual(fill('Fry the onion in 2 tbsp olive oil.', '1 onion', ['oil']), ['2 tbsp olive oil']);
});

/** Six coleslaws in two columns, with centered lines that wrap: text, middle, line, width, and height for the names. */
const slaws: [string, number, number, number, number?][] = [
  ['Classic Coleslaw',269,32,152,26], ['4 cups shredded',287,69,82], ['green cabbage',299,85,80], ['1 cup shredded',296,107,80],
  ['carrots.',288,122,38], ['1/2 cup mayonnaise',307,145,102], ['2 tbsp sugar.',308,168,72], ['1/2 tbsp apple cider',302,191,112],
  ['vinegar.',295,206,42], ['1 tsp Dijon mustard',300,231,108], ['1/2 tsp salt',267,254,66], ['1/2 tsp pepper',275,278,84],
  ['Red Cabbage Coleslaw',618,28,183,24], ['4 cups shredded',642,64,96], ['red cabbage.',643,79,66], ['1 cup shredded',648,103,78],
  ['carrots.',640,118,38], ['1/3 cup mayonnaise',659,143,98], ['2 tbsp apple cider',655,167,98], ['vinegar',653,182,40],
  ['1 tbsp sugar',643,205,80], ['1/2 tsp salt',630,230,72], ['1/2 tsp pepper',632,254,92], ['Vinegar Coleslaw',272,330,158,26],
  ['4 cups shredded',288,366,86], ['green cabbage',296,381,76], ['1 cup shredded',295,406,82], ['carrots.',288,421,38],
  ['1/2 cup sliced celery,',307,446,110], ['1/3cup apple cider',299,472,102], ['vinegar',292,488,40], ['3 tbsp olive oil',285,514,88],
  ['1 tbsp sugar',269,538,74], ['1 tsp salt',253,563,54], ['1/2 tsp black pepper',279,588,122], ['Creamy Coleslaw',620,332,160,26],
  ['4 cups shredded',638,366,88], ['cabbage',641,381,44], ['1 cup shredded',646,405,82], ['carrots.',637,420,38],
  ['3/4 cup mayonnaise',658,444,108], ['1/4 cup sour cream',655,469,104], ['1 tbsp sugar',638,495,70], ['1 tbsp lemon juice',646,520,104],
  ['1/2 tsp garlic powder',636,544,120], ['1/2 tsp salt',602,567,76], ['1/4 tsp pepper',605,591,94], ['Asian Coleslaw',272,643,150,26],
  ['4 cups shredded',285,678,90], ['cabbage',288,693,44], ['1 cup shredded',292,719,84], ['carrots.',288,734,38],
  ['1/4 cup mayonnaise',303,759,104], ['1/2-cup sliced red',301,783,106], ['bell pepper.',291,799,66], ['1/3 cup chopped green',294,823,128],
  ['onions.',295,839,40], ['1/4 cup sliced almonds',283,858,128], ['3 ttsp soy sauce',273,883,70], ['2 tbsp rice vinegar',259,909,118],
  ['1 tbsp sesame oil',251,937,106], ['1 tbsp honey',227,960,80], ['1 tsp grated ginger',237,983,116], ['Mexican Coleslaw',612,645,172,26],
  ['4 cups shredded',636,679,92], ['cabbage',639,694,44], ['1 cup shredded',643,719,84], ['carrots.',637,734,38],
  ['1 cup corn kernels',653,759,106], ['1/3 cup chopped',646,784,96], ['red onion.',647,799,58], ['1/4 cup cilantro',647,825,102],
  ['1 jalapeño, diced',632,849,108], ['3 tbsp lime juice',629,874,138], ['2 tbsp olive oil',602,900,100], ['1/2 tsp chili powder',610,927,132],
  ['1/2 tsp cumin',586,956,94], ['1/2 tsp salt',574,984,80],
];
test('centered lines that wrap are put back together, in every recipe of a picture', () => {
  const lines = slaws.map(([text, x, y, w, h = 14]) => ({ text, x: (x - w / 2) * 2, y: (y - h / 2) * 2, w: w * 2, h: h * 2 }));
  const { text, unsure } = repairText(layout(lines).join('\n'));
  const e = createEngine(bundledCatalog);
  const found = scanRecipes(text, bundledCatalog.ingredients).map(({ draft }) => [draft.title, draftLines(draft, e).slice(0, 4).map((l) => `${formatAmount(l)} ${l.ingredient.id}`).join(', '), draft.steps]);
  const mix = 'Mix everything together.';
  assert.deepEqual(found, [
    ['Classic Coleslaw', '290 g cabbage, 1 1/2 carrot, 120 ml mayonnaise, 2 tbsp sugar', mix], ['Vinegar Coleslaw', '290 g cabbage, 1 1/2 carrot, 1 celery, 80 ml vinegar', mix], ['Asian Coleslaw', '290 g cabbage, 1 1/2 carrot, 60 ml mayonnaise, 60 g bell_pepper', mix],
    ['Red Cabbage Coleslaw', '290 g cabbage, 1 1/2 carrot, 80 ml mayonnaise, 2 tbsp vinegar', mix], ['Creamy Coleslaw', '290 g cabbage, 1 1/2 carrot, 180 ml mayonnaise, 60 ml my_sour_cream', mix], ['Mexican Coleslaw', '290 g cabbage, 1 1/2 carrot, 160 g sweetcorn, 1/2 onion', mix],
  ]);
  // "3 ttsp" can be a teaspoon or a tablespoon, so the person is asked.
  assert.deepEqual(unsure, ['3 tsp soy sauce']);
});
