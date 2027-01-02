import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildRecipe, bundledCatalog, chatter, createEngine, draftLines, draftParts, draftsFromPage, emptyDraft, fillFromSteps, halfFromPage, isPraise, isTool, isWater, parseLine, scanRecipes, scanText, sectionName, splitAmounts, splitShared, stepLines, tidyDraft, type Draft,
} from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const known = bundledCatalog.ingredients;
const read = (t: string) => scanText(t, known).draft;
const box = (ingredients: string, steps = 'Mix.'): Draft => ({ ...emptyDraft, title: 'X', ingredients, steps });
const page = (node: object, body = '') => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'Honey chicken', ...node })}</script>${body}`;

test('two ingredients on one line are taken apart', () => {
  const cases: [string, string[]][] = [
    ['1 tbsp soy sauce 1/2 tsp honey', ['1 tbsp soy sauce', '1/2 tsp honey']],
    ['• 1 tbsp soy sauce, 1/2 tsp honey', ['1 tbsp soy sauce', '1/2 tsp honey']],
    ['1 tbsp soy sauce ½ tsp honey 2 cloves garlic', ['1 tbsp soy sauce', '½ tsp honey', '2 cloves garlic']],
    ['200g pasta and 3 cloves garlic', ['200g pasta', '3 cloves garlic']],
    ['2 eggs 100 g flour', ['2 eggs', '100 g flour']],
    ['100 g flour 2 eggs', ['100 g flour', '2 eggs']],
    ['2 c. à s. de sauce soja 1 c. à c. de miel', ['2 c. à s. de sauce soja', '1 c. à c. de miel']],
  ];
  for (const [line, parts] of cases) assert.deepEqual(splitAmounts(line, known), parts, line);
});

test('a second number that belongs to the same ingredient stays with it', () => {
  for (const line of ['1 can (400 g) tomatoes', '1 can 400 g tomatoes', '1 cup milk or 1/2 cup cream', '2 chicken breasts, about 200 g each', '1 onion, 1/2 cup chopped', '1 pack 12 slices bread', '2 x 400 g cans tomatoes', '2 large potatoes cut into 2 cm cubes', '1 tbsp butter plus 1 tsp for the pan',
    '2-3 cloves garlic', '1 1/2 cups flour', '1 cup 2% milk', '100 g flour type 00', 'salt', '1 egg (or 2 tbsp yogurt)', '250 g chicken thighs 4 pieces']) assert.deepEqual(splitAmounts(line, known), [line], line);
  // One food in two amounts is added up.
  assert.deepEqual(draftLines(box('1 cup plus 2 tbsp milk'), engine).map((l) => [l.ingredient.id, l.qty, l.unit]), [['milk', 270, 'ml']]);
  assert.deepEqual(parseLine('2 x 400 g cans chickpeas'), { qty: 2, unit: 'can', name: 'chickpeas' });
});

test('plain water is never an ingredient, and how much is kept beside the list', () => {
  for (const w of ['water', 'cold water', 'warm water', 'Boiling water', 'ice water', 'water as needed', 'pasta water', 'eau', 'eau tiède', 'd’eau froide', 'ماء', 'ماء دافئ']) assert.ok(isWater(w), w);
  for (const w of ['rose water', 'orange blossom water', 'coconut water', 'sparkling water', 'watermelon', 'water chestnuts', 'eau de rose', 'eau de fleur d’oranger', 'ماء ورد', 'ماء زهر', 'soda water']) assert.ok(!isWater(w), w);
  const d = read('Rice\nIngredients\n1 cup rice\n2 cups water\nWater, as needed\nSteps\nBoil the rice in the water for 10 minutes.');
  assert.equal(d.ingredients, '1 cup rice');
  const own = buildRecipe(d, engine, 'r');
  assert.deepEqual(own.recipe.water, [{ qty: 480, unit: 'ml' }]);
  assert.deepEqual(own.ingredients, []);
  // Typed by hand, or saved by an older version: the same.
  assert.deepEqual(buildRecipe(box('200 g rice\n500 ml water'), engine, 'r').recipe.lines.map((l) => l.id), ['rice']);
});

test('water from an earlier recipe isn’t added to the next one because its steps mention water', () => {
  const old = { id: 'my_water', name: 'Water', one: 'water', many: 'water', category: 'cupboard' as const, traits: [], custom: true };
  const before = createEngine({ ...bundledCatalog, ingredients: [...known, old] });
  assert.deepEqual(fillFromSteps(box('200 g pasta', 'Boil the pasta in salted water.\nDrain the water.'), before, ['salt']).added, []);
});

test('tools are told from food', () => {
  for (const t of ['1 large mixing bowl', 'Whisk', 'Baking tray', 'baking tray lined with paper', '10-inch skillet', 'Food processor', 'Parchment paper', '1 sharp knife', 'Measuring cups and spoons', 'Wooden skewers', 'Cutting board', 'Air fryer', 'un saladier', '1 poêle antiadhésive', 'plaque de cuisson', 'papier sulfurisé', 'وعاء كبير', 'مقلاة']) assert.ok(isTool(t), t);
  for (const t of ['1 tin tomatoes', '2 tins chickpeas', 'chicken skewers', '250 g lasagne sheets', 'rice paper', '1 jar pasta sauce', '1 pot yogurt', 'butter for the pan', 'oil for the frying pan', '1 kg de moules', '2 sheets nori', 'puff pastry sheet', '200 g potatoes', 'panko', 'grilled peppers', 'bread', '1 pan-fried egg', 'feuille de laurier', 'plat de côtes']) assert.ok(!isTool(t), t);
  const d = read('Brownies\nEquipment\nFood processor\nWhisk\nIngredients\n200 g chocolate\n1 mixing bowl\n2 eggs\n1 whisk\nLarge frying pan\nDirections\nMelt the chocolate in a large\nmixing bowl.\nBake for 20 minutes.');
  assert.deepEqual(d.ingredients.split('\n'), ['200 g chocolate', '2 eggs']);
  assert.deepEqual(stepLines(d.steps), ['Melt the chocolate in a large mixing bowl.', 'Bake for 20 minutes.']);
});

test('praise and the description stay out of the steps', () => {
  for (const t of ['Delicious, easy', 'The best honey garlic chicken recipe you will ever make!', 'Quick and healthy', 'This is a delicious, easy weeknight dinner that the whole family loves.', 'Délicieux et facile', 'وصفة سهلة ولذيذة']) assert.ok(isPraise(t), t);
  for (const t of ['Simple syrup goes in last.', 'Add the best tomatoes you have.', 'Season until it tastes delicious.', 'Serve with a simple salad.', 'Rest for 5 minutes.', '2. Easy does it: fold slowly.', 'The dough should be sticky.']) assert.ok(!isPraise(t), t);
  const text = read('Honey garlic chicken\nThis is a delicious, easy weeknight dinner that the whole family loves.\nMy grandmother made it every Sunday in her little house.\nIngredients\n500 g chicken breast\n1 tbsp soy sauce 1/2 tsp honey\nDirections\nDelicious, easy\nSlice the chicken. So delicious and easy!\nFry for 10 minutes.');
  assert.deepEqual([text.title, text.ingredients.split('\n'), text.steps.split('\n')], ['Honey garlic chicken', ['500 g chicken breast', '1 tbsp soy sauce', '1/2 tsp honey'], ['Slice the chicken.', 'Fry for 10 minutes.']]);
  const link = draftsFromPage(page({ description: 'My aunt’s chicken from the coast.', recipeIngredient: ['500 g chicken', '1 tbsp soy sauce 1/2 tsp honey', '2 cups water', '1 large skillet'], recipeInstructions: 'Delicious, easy. My aunt’s chicken from the coast. Slice the chicken. Fry for 10 minutes.' }), 'https://a.com', known)[0]!;
  assert.deepEqual([link.ingredients.split('\n'), link.steps, link.water], [['500 g chicken', '1 tbsp soy sauce', '1/2 tsp honey'], 'Slice the chicken. Fry for 10 minutes.', '2 cups water']);
  // Praise with an action in it is kept, and shown to look at. Praise alone is better than no steps.
  assert.deepEqual(chatter('This delicious chicken can be cooked in one pan.\nFry it.\nGet the recipe at www.a.com'), ['This delicious chicken can be cooked in one pan.', 'Get the recipe at www.a.com']);
  // Steps before the list are still steps.
  assert.equal(stepLines(read('Salad\nChop the tomatoes finely.\nUsing a fork, crush the feta.\nIngredients\n2 tomatoes\n100 g feta').steps).length, 2);
});

test('sauce, meat and toppings are parts of one recipe', () => {
  for (const [line, name] of [['For the sauce:', 'Sauce'], ['SAUCE', 'Sauce'], ['Toppings', 'Toppings'], ['Meat:', 'Meat'], ['Garlic sauce:', 'Garlic sauce'], ['Ingredients for the sauce', 'Sauce'], ['Pour la garniture :', 'Garniture'], ['الصلصة:', 'الصلصة']] as const) assert.equal(sectionName(line), name, line);
  for (const line of ['Ingredients:', 'Ingredients for 4', 'Steps:', '200 g sauce', 'Equipment:', 'Soy sauce', 'Notes:', 'Chicken']) assert.equal(sectionName(line), null, line);
  const text = 'Beef tacos\nIngredients\nFor the meat:\n500 g minced beef\n1 tsp salt\nSauce\n100 g yogurt\n1/2 tsp salt\n1 lemon\nToppings:\n1 onion\nParsley\nMethod\nMeat:\nFry the beef for 10 minutes.\nSauce:\nMix the yogurt with the lemon.';
  assert.equal(scanRecipes(text, known).length, 1);
  const d = read(text);
  assert.deepEqual(d.ingredients.split('\n'), ['Meat:', '500 g minced beef', '1 tsp salt', 'Sauce:', '100 g yogurt', '1/2 tsp salt', '1 lemon', 'Toppings:', '1 onion', 'Parsley']);
  const { recipe } = buildRecipe(d, engine, 'r');
  assert.deepEqual(recipe.parts!.map((p) => [p.name, p.lines.map((l) => l.id)]), [['Meat', ['beef', 'salt']], ['Sauce', ['yogurt', 'salt', 'lemon']], ['Toppings', ['onion', 'parsley']]]);
  // Salt is bought once, and each part says its own share.
  assert.equal(recipe.lines.find((l) => l.id === 'salt')!.qty, 1.5);
  assert.deepEqual(recipe.parts!.flatMap((p) => p.lines.filter((l) => l.id === 'salt').map((l) => Math.round(l.share! * 300))), [200, 100]);
  assert.deepEqual(recipe.steps.map((s) => s.part), ['Meat', 'Sauce']);
  assert.deepEqual(engine.steps(engine.resolve(recipe, [], { diets: [], avoid: [], cuisines: [], maxMinutes: null, servings: 2, staples: [] })).map((s) => s.part), ['Meat', 'Sauce']);
  assert.equal(stepLines(d.steps).length, 2);
});

test('a recipe without parts stays one list, and added foods don’t land in the last part', () => {
  assert.deepEqual(draftParts(box('200 g rice\n1 onion'), engine), []);
  assert.equal(buildRecipe(box('200 g rice\n1 onion'), engine, 'r').recipe.parts, undefined);
  assert.equal(read('Dip\nIngredients\nFor the dip:\n200 g yogurt\n1 lemon\nMethod\nMix the yogurt and lemon.').ingredients, '200 g yogurt\n1 lemon');
  assert.equal(fillFromSteps(box('200 g rice\nSauce:\n100 g yogurt', 'Fry 2 onions.'), engine).draft.ingredients, '200 g rice\n2 onions\nSauce:\n100 g yogurt');
});

test('a page’s own headings come along, though its data is one flat list', () => {
  const list = ['500 g minced beef', '1 tsp paprika', '100 g yogurt', '1 lemon', '1 onion'];
  const body = `<h1>Tacos</h1><h3>Ingredients</h3><h4>Meat</h4><ul><li>500 g minced beef</li><li>1 tsp paprika</li></ul><h4>Yogurt sauce</h4><ul><li>▢ 100 g yogurt</li><li>1 <b>lemon</b></li></ul><h4>Toppings</h4><ul><li>1 onion</li></ul><h3>Steps</h3><p>Fry it.</p>`;
  const d = draftsFromPage(page({ recipeIngredient: list, recipeInstructions: [{ '@type': 'HowToSection', name: 'Meat', itemListElement: [{ '@type': 'HowToStep', text: 'Fry the beef.' }] }, { '@type': 'HowToSection', name: 'Sauce', itemListElement: [{ text: 'Mix the yogurt.' }] }] }, body), 'https://a.com', known)[0]!;
  assert.deepEqual(d.ingredients.split('\n'), ['Meat:', list[0], list[1], 'Yogurt sauce:', list[2], list[3], 'Toppings:', list[4]]);
  assert.deepEqual(d.steps.split('\n'), ['Meat:', 'Fry the beef.', 'Sauce:', 'Mix the yogurt.']);
  // Without headings between them, nothing is made up.
  assert.doesNotMatch(draftsFromPage(page({ recipeIngredient: list, recipeInstructions: 'Fry.' }, `<h3>Ingredients</h3><ul>${list.map((l) => `<li>${l}</li>`).join('')}</ul>`), 'https://a.com', known)[0]!.ingredients, /:/);
});

test('links are found without https, inside other words', () => {
  const url = (t: string) => splitShared(t).url;
  assert.equal(url('Check this bbcgoodfood.com/recipes/easy-pancakes!'), 'https://bbcgoodfood.com/recipes/easy-pancakes');
  assert.equal(url('www.allrecipes.com'), 'https://www.allrecipes.com/');
  assert.equal(url('vm.tiktok.com/ZMabc/ so good'), 'https://vm.tiktok.com/ZMabc/');
  assert.equal(url('<https://a.com/r>'), 'https://a.com/r');
  assert.equal(url('(see https://a.com/Cake_(dish))'), 'https://a.com/Cake_(dish))'.slice(0, -1));
  assert.equal(url('شاهد https://a.com/r، رائع'), 'https://a.com/r');
  for (const t of ['mix.Then add 1/2 cup', '1/2 oz.of milk', 'me@site.com', 'Bake at 180. Serve.', 'salt/pepper']) assert.equal(url(t), null, t);
});

test('recipe data is found in the other ways sites write it', () => {
  const node = { '@type': 'http://schema.org/Recipe', name: 'Soup', recipeIngredient: ['1 onion'], recipeInstructions: 'Boil it.' };
  const of = (raw: string, type = 'application/ld+json') => draftsFromPage(`<script type="${type}">${raw}</script>`, 'https://a.com', known)[0]?.title;
  assert.equal(of(JSON.stringify(node)), 'Soup');
  assert.equal(of(`<!-- ${JSON.stringify(node)} -->`), 'Soup');
  assert.equal(of(`//<![CDATA[\n${JSON.stringify([node])}\n//]]>`), 'Soup');
  assert.equal(of(JSON.stringify(node), 'application/ld&#x2B;json'), 'Soup');
  assert.equal(of(JSON.stringify({ '@type': 'WebPage', mainEntityOfPage: node })), 'Soup');
  // Half a recipe is better than nothing.
  const { recipeInstructions: _, ...half } = node;
  assert.equal(draftsFromPage(page(half), 'https://a.com', known).length, 0);
  assert.equal(halfFromPage(`<script type="application/ld+json">${JSON.stringify(half)}</script>`, 'https://a.com', known)?.ingredients, '1 onion');
});

test('text that was already right isn’t touched', () => {
  const d = box('200 g rice\nSauce:\n1 tbsp soy sauce');
  assert.equal(tidyDraft(d, known), d);
});
