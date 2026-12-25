import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  emptyDraft, missingFromList,
  arrange, buildRecipe, bundledCatalog, draftsFromPage, prepSteps, scanRecipes, readEmbed, isShortLink, platformOf, joinPages, readVideo, cleanLink, createEngine, draftFromPage, draftLines, embedAddress, mergeFrames, scanText, splitShared, type TextLine,
} from '../src/index.ts';

const known = bundledCatalog.ingredients;
const engine = createEngine(bundledCatalog);
const scan = (t: string) => { const { draft } = scanText(t, known); return { ...draft, ing: draft.ingredients.split('\n'), st: draft.steps.split('\n'), ids: draftLines(draft, engine).map((l) => l.ingredient.id) }; };

test('a printed card with wrapped lines and phone clutter around it', () => {
  const r = scan(`9:41
87%
@kitchen.notes Follow
LEMON GARLIC CHICKEN
Serves 4 | Total time: 35 minutes
INGREDIENTS
6OO g chicken thighs
l tbsp olive oil
4 cloves garlic,
finely chopped
1/2 tsp paprika
1 lemon
Salt
METHOD
1. Rub the chicken with paprika and
salt. Heat the oil in a wide pan.
2. Fry the chicken for 12 minutes, until
there is no pink inside.
3. Add the garlic for 1 minute, then the lemon.
1,204 likes
View all 32 comments`);
  assert.equal(r.title, 'Lemon garlic chicken');
  assert.equal(r.servings, '4');
  assert.equal(r.minutes, '35');
  assert.deepEqual(r.ing, ['600 g chicken thighs', '1 tbsp olive oil', '4 cloves garlic, finely chopped', '1/2 tsp paprika', '1 lemon', 'Salt']);
  assert.deepEqual(r.ids, ['chicken', 'oil', 'garlic', 'paprika', 'lemon', 'salt']);
  assert.equal(r.st.length, 3);
  assert.match(r.st[0]!, /paprika and salt\. Heat the oil/);
});

test('a caption on one line, with emoji, hashtags and a plug', () => {
  const r = scan('CREAMY tomato pasta in 20 min 🍅 200g pasta • 3 cloves garlic • 2 tbsp tomato paste • 150ml cream • 40g parmesan • basil. Fry garlic 1 min. Stir in the tomato paste for 2 minutes. Add cream, toss with pasta and parmesan. Save this!! #pasta #dinner');
  assert.deepEqual(r.ids, ['pasta', 'garlic', 'tomato_paste', 'cream', 'parmesan', 'basil']);
  assert.match(r.title, /tomato pasta/i);
  assert.equal(r.st.length, 3, r.steps);
  assert.doesNotMatch(r.steps + r.title, /#|save this/i);
});

test('a caption with commas', () => {
  const r = scan('Easy shakshuka!\n4 eggs, 1 can chopped tomatoes, 1 onion, 2 cloves garlic, 1 tsp cumin\nCook the onion and garlic for 8 minutes.\nAdd tomatoes and simmer 10 minutes.\nCrack in the eggs and cover for 6 minutes.');
  assert.deepEqual(r.ids, ['egg', 'canned_tomatoes', 'onion', 'garlic', 'cumin']);
  assert.equal(r.st.length, 3);
});

test('a French recipe', () => {
  const r = scan(`Crêpes de Mamie
Pour 4 personnes
Ingrédients :
250 g de farine
4 œufs
1/2 l de lait
50 g de beurre
1 pincée de sel
Préparation :
Mélangez la farine et les œufs.
Versez le lait petit à petit et laissez reposer 30 minutes.
Faites cuire les crêpes dans une poêle bien chaude.`);
  assert.equal(r.title, 'Crêpes de Mamie');
  assert.equal(r.servings, '4');
  assert.deepEqual(r.ids, ['flour', 'egg', 'milk', 'butter', 'salt']);
  assert.deepEqual(draftLines(r, engine).map((l) => [Math.round(l.qty * 100) / 100, l.unit]), [[250, 'g'], [4, 'pcs'], [500, 'ml'], [50, 'g'], [0.25, 'tsp']]);
  const { recipe } = buildRecipe(r, engine, 'own_1');
  assert.equal(recipe.steps[1]!.timer, 30);
  assert.match(recipe.steps[0]!.text, /\{flour\+=farine\}/);
});

test('no headings at all', () => {
  const r = scan('Garlic rice\n200 g rice\n3 cloves garlic\n1 tbsp butter\nMelt the butter and fry the garlic for 2 minutes.\nAdd the rice and 400 ml water, cover and cook 15 minutes.');
  assert.deepEqual(r.ids, ['rice', 'garlic', 'butter']);
  assert.equal(r.st.length, 2);
});

test('on-screen text from a video, and a misread litre', () => {
  const r = scan('18:42 76%\nCrispy chickpeas\n2 cans chickpeas\ndried very well\n2 tbsp oil\n1 1 vegetable stock\nRoast at 200 °C\nfor 25 minutes\n1 lime\nSqueeze over the lime');
  assert.equal(r.title, 'Crispy chickpeas');
  assert.deepEqual(r.ing, ['2 cans chickpeas, dried very well', '2 tbsp oil', '1 l vegetable stock', '1 lime']);
  assert.deepEqual(r.st, ['Roast at 200 °C for 25 minutes', 'Squeeze over the lime']);
});

test('an ingredient the reader missed is noticed in the steps', () => {
  const miss = (ingredients: string, steps: string) => missingFromList({ ...emptyDraft, ingredients, steps }, engine, ['oil']).map((i) => i.id);
  assert.deepEqual(miss('2 cans chickpeas', 'Toss the chickpeas in oil. Squeeze over the lime.'), ['lime']);
  assert.deepEqual(miss('2 tbsp tomato paste\n200 ml almond milk', 'Stir the tomato paste into the milk.'), []);
  assert.deepEqual(miss('250 g de farine', 'Ajoutez les œufs et le beurre.'), ['egg', 'butter']);
});

test('text that is not a recipe is reported as such', () => {
  for (const t of ['', '9:41', 'EXIT', 'Best pizza in town\nOpen daily']) { const s = scanText(t, known); assert.ok(!(s.hasIngredients && s.hasSteps), t); }
});

const at = (text: string, x: number, y: number, w = text.length * 10, h = 20): TextLine => ({ text, x, y, w, h });
test('two columns are read one after the other, tables row by row', () => {
  const page = [at('Lentil soup', 200, 0, 300, 40), ...['Ingredients', '250 g red lentils', '1 onion chopped', '2 carrots, diced'].map((t, i) => at(t, 0, 100 + i * 30)), ...['Method', 'Rinse the lentils well.', 'Cook the onion gently.', 'Simmer for 18 minutes.'].map((t, i) => at(t, 400, 102 + i * 30))];
  assert.deepEqual(arrange([...page].reverse()), ['Lentil soup', 'Ingredients', '250 g red lentils', '1 onion chopped', '2 carrots, diced', 'Method', 'Rinse the lentils well.', 'Cook the onion gently.', 'Simmer for 18 minutes.']);
  assert.deepEqual(arrange([at('200 g', 0, 0), at('flour', 300, 2), at('2', 0, 30), at('eggs', 300, 31), at('50 ml', 0, 60), at('milk', 300, 61)]), ['200 g flour', '2 eggs', '50 ml milk']);
});

test('video frames: repeats collapse, different amounts do not', () => {
  assert.deepEqual(mergeFrames([['2 cans chickpeas'], ['2 cans chickpeas DRY them'], ['2 cans chickpeas', '2 tbsp oil'], ['1 tbsp oil'], ['12:30']]), ['2 cans chickpeas DRY them', '2 tbsp oil', '1 tbsp oil']);
});

test('recipe pages, captions and links', () => {
  const ld = { '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe'], name: 'Soup &amp; bread', recipeYield: ['4', '4 bowls'], totalTime: 'PT1H5M', recipeCuisine: 'French', recipeIngredient: ['250 g red lentils'], recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: 'Simmer <b>18 minutes</b>' }] }] }] };
  const d = draftFromPage(`<script type="application/ld+json">{bad</script><script type="application/ld+json">${JSON.stringify(ld)}</script>`, 'https://a.fr/x')!;
  assert.deepEqual([d.title, d.servings, d.minutes, d.cuisine, d.ingredients, d.steps, d.source], ['Soup & bread', '4', '65', 'French', '250 g red lentils', 'Simmer 18 minutes', 'https://a.fr/x']);
  assert.equal(draftFromPage('<p>hello</p>', ''), null);
  assert.deepEqual(readEmbed(JSON.stringify({ title: 'a &amp; b', thumbnail_url: 'https://x.y/z.jpg' })), { caption: 'a & b', image: 'https://x.y/z.jpg' });
  assert.deepEqual(readEmbed(JSON.stringify({ title: 5, thumbnail_url: 'file:///x' })), { caption: '', image: null });
  assert.deepEqual(readEmbed('<html>'), { caption: '', image: null });
  assert.deepEqual(['https://pin.it/abc', 'https://www.pinterest.fr/pin/12/', 'https://www.pinterest.co.uk/pin/1/', 'https://notpinterest.com/pin/1', 'https://pinterest.com.evil.example/pin/1'].map(platformOf), ['pinterest', 'pinterest', 'pinterest', 'web', 'web']);
  assert.deepEqual([isShortLink('https://pin.it/abc', 'pinterest'), isShortLink('https://www.pinterest.fr/pin/12/', 'pinterest'), isShortLink('https://vm.tiktok.com/x', 'tiktok')], [true, false, true]);
  assert.equal(embedAddress('https://www.tiktok.com/@a/video/1?x=1', 'tiktok'), 'https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40a%2Fvideo%2F1');
  assert.deepEqual(splitShared('Look! https://vm.tiktok.com/abc/, wow'), { url: 'https://vm.tiktok.com/abc/', rest: 'Look! , wow' });
  for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'http://localhost/x', 'https://a:b@example.com', 'two words']) assert.equal(cleanLink(bad), null, bad);
});

const shot1 = ['13:12', 'chef.salma', 'Follow', 'chef.salma One pan harissa chicken 🍋', 'Ingredients:', '- 600g chicken thighs', '- 2 tbsp olive oil', '- 1 lemon', 'Method:', '1. Rub the chicken with oil.', '2. Bake for 35 minutes.', 'Add a comment for chef.salma...'];
const shot2 = ['13:13', 'chef.salma', '- 1 lemon', 'Method:', '1. Rub the chicken with oiI.', '2. Bake for 35 minutes.', '3. Rest and serve with couscous.', '#dinner #chicken', 'View all 214 comments'];
test('screenshots of a scrolled caption: the overlap is read once, and the account name is not the title', () => {
  const r = scan(joinPages([shot1, shot2]).join('\n'));
  assert.equal(r.title, 'One pan harissa chicken');
  assert.deepEqual(r.ing, ['600g chicken thighs', '2 tbsp olive oil', '1 lemon']);
  assert.equal(r.st.length, 3, r.steps);
  assert.equal(scan('cookwithmona\ncookwithmona Garlic rice\n200 g rice\nBoil the rice for 12 minutes.').title, 'Garlic rice');
  assert.deepEqual(scan('Rice\n200 g rice\nsalt\nsalt and pepper\nBoil the rice for 12 minutes.').ids.slice(0, 2), ['rice', 'salt']);
});

test('a number at the end of a line is not the servings', () => assert.equal(scan('Harissa chicken #2\nServes 4\n600 g chicken\nFry it for 9 minutes.').servings, '4'));

test('pictures without an overlap are kept whole', () => {
  assert.deepEqual(joinPages([['Ingredients', '2 eggs', '1 onion'], ['Method', 'Fry the onion.', 'Add 2 eggs.']]), ['Ingredients', '2 eggs', '1 onion', 'Method', 'Fry the onion.', 'Add 2 eggs.']);
});

/** A made-up video: [from second, text on screen]. */
const film = (cuts: [number, string][], end: number) => {
  let reads = 0;
  const grab = async (ms: number) => cuts.filter(([at]) => at * 1000 <= Math.min(ms, end * 1000)).at(-1)![1];
  const read = async (s: string) => { reads += 1; return s ? [s] : []; };
  return { run: (seconds?: number) => readVideo(seconds, grab, read, () => false, () => {}), reads: () => reads };
};
test('a video is read closely only where its text changes', async () => {
  const still = film([[0, '2 cans chickpeas']], 60);
  await still.run(60);
  assert.ok(still.reads() <= 30, String(still.reads()));
  const cuts: [number, string][] = [[0, ''], [4, '2 cans chickpeas'], [7, '2 tbsp oil'], [9, '1 lime'], [12, 'Roast for 25 minutes'], [20, '']];
  const busy = film(cuts, 60);
  assert.deepEqual(mergeFrames(await busy.run(60)), ['2 cans chickpeas', '2 tbsp oil', '1 lime', 'Roast for 25 minutes']);
  assert.ok(busy.reads() < 42, String(busy.reads()));
});
test('a shared video of unknown length is read past the first minute while there is something new', async () => {
  const long = film([[0, 'Lentil soup'], [55, '250 g lentils'], [64, '1 onion'], [75, 'Simmer for 18 minutes']], 80);
  assert.ok(mergeFrames(await long.run()).includes('Simmer for 18 minutes'));
  assert.ok(long.reads() < 48, String(long.reads()));
});
test('a frame that can’t be opened is skipped, and one that can’t be opened at all fails', async () => {
  let n = 0;
  assert.deepEqual(await readVideo(6, async () => { n += 1; if (n === 1) throw new Error('x'); return 'a'; }, async () => ['2 eggs'], () => false, () => {}).then((f) => mergeFrames(f)), ['2 eggs']);
  await assert.rejects(readVideo(6, async () => { throw new Error('x'); }, async () => [], () => false, () => {}));
});

const many = (t: string) => scanRecipes(t, known).map((s) => ({ title: s.draft.title, ing: s.draft.ingredients.split('\n').filter(Boolean), st: s.draft.steps.split('\n').filter(Boolean), guessed: !!s.guessed }));
const titles = (t: string) => many(t).map((r) => r.title);

test('several sauces, as lists or on one line each', () => {
  const r = many('3 easy sauces for pasta\n1. Garlic yogurt sauce\n200 g yogurt\n2 cloves garlic\n1 lemon\n2. Tomato sauce\n1 can tomatoes\n1 onion\n2 tbsp olive oil\n3. Basil pesto\n1 handful basil\n40 g parmesan\n50 ml olive oil');
  assert.deepEqual(r.map((x) => [x.title, x.ing.length, x.guessed]), [['Garlic yogurt sauce', 3, true], ['Tomato sauce', 3, false], ['Basil pesto', 3, true]]);
  assert.deepEqual(r[1]!.st, [], 'an onion and canned tomatoes have to be cooked, so no step is made up');
  const line = many('3 SAUCES YOU NEED 🔥 1️⃣ Tahini sauce: 100g tahini, 1 lemon, 2 cloves garlic 2️⃣ Harissa mayo: 4 tbsp mayonnaise, 1 tbsp harissa 3️⃣ Honey mustard: 2 tbsp mustard, 1 tbsp honey, 1 tbsp vinegar #sauce');
  assert.deepEqual(line.map((x) => [x.title, x.ing.length]), [['Tahini sauce', 3], ['Harissa mayo', 2], ['Honey mustard', 3]]);
});
test('several full recipes, in English and French', () => {
  const r = many('Garlic rice\nServes 2\nIngredients\n200 g rice\n3 cloves garlic\nMethod\n1. Fry the garlic for 2 minutes.\n2. Add the rice and cook 15 minutes.\nCucumber salad\nServes 4\nIngredients\n1 cucumber\n100 g yogurt\nMethod\n1. Slice the cucumber.\n2. Stir in the yogurt.');
  assert.deepEqual(r.map((x) => [x.title, x.ing.length, x.st.length]), [['Garlic rice', 2, 2], ['Cucumber salad', 2, 2]]);
  assert.deepEqual(titles('2 recettes de crêpes\nCrêpes salées\n250 g de farine\n4 œufs\n1/2 l de lait\nMélangez la farine et les œufs.\nCrêpes sucrées\n250 g de farine\n3 œufs\n50 g de sucre\nMélangez le tout.'), ['Crêpes salées', 'Crêpes sucrées']);
});
test('ways to cook one thing share its ingredients', () => {
  const r = many('Pasta 3 ways\nIngredients\n200 g pasta\n1 tsp salt\nMethod 1: Classic\nBoil the pasta in salted water for 10 minutes.\nMethod 2: One pot\nPut the pasta in a pan and cover with cold water.\nMethod 3: Boil the pasta for 5 minutes, then bake it for 15 minutes.');
  assert.deepEqual(r.map((x) => x.title), ['Pasta, classic', 'Pasta, one pot', 'Pasta, method 3']);
  assert.ok(r.every((x) => x.ing.length === 2 && x.st.length === 1));
  assert.deepEqual(titles('3 ways to cook rice\n1. Stovetop\nRinse the rice.\nBoil it for 12 minutes.\n2. Oven\nBake the rice with stock for 25 minutes.'), ['Rice, stovetop', 'Rice, oven']);
});
test('one dish with a sauce, a filling or numbered steps stays one recipe', () => {
  for (const t of [
    'Falafel bowl\nIngredients\nFor the sauce\n100 g yogurt\n1 lemon\nTahini drizzle\n2 tbsp tahini\n1 tbsp water\nSalad\n1 cucumber\n2 tomatoes\nMethod\n1. Chop the cucumber.\n2. Mix the yogurt and lemon.',
    'Lemon chicken\nIngredients\n600 g chicken\n1 lemon\nMethod\n1. Sauce\nMix the lemon and oil.\n2. Chicken\nFry the chicken for 12 minutes.',
    'Harissa pasta\nIngredients\n200 g pasta\nHarissa\n2 cloves garlic\n1 onion\nMethod\nBoil the pasta.\nStir in the harissa.',
    'Garlic rice\n200 g rice\n3 cloves garlic\nBoil the rice for 12 minutes.\nGarlic rice\n200 g rice\n3 cloves garlic',
    'Banana bread\n3 bananas\n200 g flour\nMash the bananas and mix everything.\nBake for 50 minutes.\nVariation 1: add walnuts',
    joinPages([shot1, shot2]).join('\n'),
  ]) assert.equal(many(t).length, 1, t);
  assert.deepEqual(titles('Chicken wraps\nMarinade\n100 g yogurt\n1 tbsp paprika\nGarlic sauce\n2 cloves garlic\n100 g yogurt\nMethod\nMarinate the chicken for 30 minutes.\nFry it for 10 minutes.\nLentil soup\n250 g red lentils\n1 onion\nCook the onion for 5 minutes.\nAdd the lentils and simmer for 18 minutes.'), ['Chicken wraps', 'Lentil soup']);
});
test('a web page with several recipes gives them all once', () => {
  const one = (name: string) => ({ '@type': 'Recipe', name, recipeIngredient: ['2 eggs'], recipeInstructions: 'Fry.' });
  assert.deepEqual(draftsFromPage(`<script type="application/ld+json">${JSON.stringify({ '@graph': [one('A'), one('B'), one('A')] })}</script>`, 'https://a.fr').map((d) => d.title), ['A', 'B']);
});
test('prep words become steps, unless they are already there', () => {
  const steps = (ingredients: string, st = '') => prepSteps({ ...emptyDraft, ingredients, steps: st }, engine);
  assert.deepEqual(steps('1 onion, finely chopped\n2 chopped carrots\n1 grated zucchini'), ['Finely chop the onion.', 'Chop the carrots.', 'Grate the zucchini.']);
  assert.deepEqual(steps('1 can chopped tomatoes\n300 g minced beef\n2 slices sliced bread'), []);
  assert.deepEqual(steps('1 chopped onion', 'Chop the onion and fry it.'), []);
  assert.deepEqual(steps('1 oignon émincé'), ['Émincer : oignon.']);
});
