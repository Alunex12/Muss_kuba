import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  bundledCatalog, cleanLine, closest, createEngine, defaultPreferences, draftLines, draftsFromPage, kcalPer100, kinSwaps, macroText, macrosIn, macrosOf, macrosPer100, monthGrid, monthText, roundup, suggestIcon, type Ingredient, type Recipe,
} from '../src/index.ts';

const known = bundledCatalog.ingredients;
const engine = createEngine(bundledCatalog);
const page = (recipeIngredient: string[]) => draftsFromPage(`<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'X', recipeIngredient, recipeInstructions: 'Cook it all.' })}</script>`, 'https://a.com', known)[0]!;
const reads = (...lines: string[]) => draftLines(page(lines), engine).map((l) => `${+l.qty.toFixed(1)} ${l.unit} ${l.ingredient.id}`);

test('ingredient lines from real recipe sites are understood', () => {
  const all = readFileSync(new URL('fixtures/real-lines.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
  const lines = all.flatMap((l) => draftLines(page([l]), engine));
  const strange = lines.filter((l) => l.isNew);
  assert.ok(strange.length <= all.length * 0.06, `${strange.length} of ${all.length}: ${strange.map((l) => l.name).join(', ')}`);
  // No remark, price, unit or bracket ends up in a name.
  for (const l of lines) assert.doesNotMatch(l.name, /[()$*/]|\bnote\b|^(?:c|tbsp|tsp|oz|lb|pkg)\b\.?|^\W/i, l.name);
  for (const l of page(all).ingredients.split('\n')) assert.doesNotMatch(l, /[()$*]|\bnote \d/i, l);
});

test('each way of writing an amount', () => {
  assert.deepEqual(reads('200g/ 6 oz x 1 fresh burrata cheese ((Aus: Paesanella is my go-to, Note 1))', '500g/ 1 lb (4 cups) cherry or grape tomatoes', '2 tbsp eschalot (, finely chopped (US: shallot), ~1/2 small (Note 3 subs))'), ['200 g burrata', '500 g cherry_tomatoes', '2 tbsp shallot']);
  assert.deepEqual(reads('4 (6- to 8-oz.) boneless, skinless chicken breasts', '1/2 c. heavy cream', '1 tbsp. extra-virgin olive oil', '2 (15-oz.) cans black beans, rinsed, drained', '15 oz. can chickpeas (drained, $0.86)', '1 (17-oz.) pkg. gnocchi'), ['4 pcs chicken', '120 ml cream', '1 tbsp oil', '2 can beans', '1 can chickpeas', '482 g gnocchi']);
  assert.deepEqual(reads('1/4 tsp. to 1/2 tsp. cayenne pepper', '3 - 3 1/2 cups oil for frying', '2 ribs celery ($0.70)', '1 garlic head (, cut in half)', 'Salt and Pepper to taste ($0.04)'), ['0.5 tsp cayenne', '840 ml oil', '2 pcs celery', '10 clove garlic', '0 pcs salt', '0 pcs pepper']);
  assert.deepEqual(reads('Cooked white rice, chopped scallions, and toasted sesame seeds, for serving'), ['0 pcs rice', '0 pcs spring_onion', '0 pcs sesame_seeds']);
  // How it is cut stays, so the app can still add the chopping to the steps.
  assert.equal(page(['2 tbsp eschalot (, finely chopped (US: shallot), ~1/2 small (Note 3 subs))']).ingredients, '2 tbsp eschalot, finely chopped');
});

test('a clean line comes back as it was', () => {
  for (const l of ['2 onions', '1 1/2 cups flour', '200 g rice', '2 c. à s. de sauce soja', '1 c. à c. de sel', '2-3 cloves garlic', 'نصف كوب حليب', '1 can tomatoes', 'salt', '2 tbsp butter, melted', '3 œufs']) assert.equal(cleanLine(l), l);
});

test('a page that only names dishes gives their links', () => {
  const at = 'https://www.site.com/lists/lazy-dinners/';
  const slide = (n: string, i: number) => `<div><span>${i}</span><h2><p><strong>${n}</strong></p></h2></div><div><p>It’s hard to beat <a href="/best-chicken/">chicken recipes</a>.</p><p>Get the <a href="https://www.site.com/r/${i}/"><strong>${n} recipe</strong></a>.</p></div><h2>${n}</h2>`;
  const names = ['Creamy chicken', 'Shrimp &amp; Veggies', 'The Original Pie', 'Baked Cod'];
  const list = JSON.stringify({ '@type': 'ItemList', itemListElement: names.map((name, i) => ({ '@type': 'ListItem', name, url: `${at}#slide-${i}` })) });
  assert.deepEqual(roundup(`<title>20 Lazy Dinners</title><script type="application/ld+json">${list}</script>${names.map(slide).join('')}`, at), ['Creamy chicken', 'Shrimp & Veggies', 'The Original Pie', 'Baked Cod'].map((title, i) => ({ title, url: `https://www.site.com/r/${i}/` })));
  // An ordinary recipe isn't a list, whatever it links to.
  assert.deepEqual(roundup('<title>Chicken</title><h2>Ingredients</h2><ul><li><a href="/onion">1 onion</a></li></ul><h2>You may also like</h2><h3><a href="/r/1">Soup</a></h3><h3><a href="/r/2">Pie</a></h3><h3><a href="/r/3">Cake</a></h3>', at), []);
  assert.deepEqual(roundup(names.map(slide).join('').replaceAll('https://www.site.com', 'javascript:'), at), []);
});

const mine = (name: string, traits: Ingredient['traits'] = []): Ingredient => ({ id: `my_${name}`, name, one: name, many: name, category: 'dairy', traits, custom: true });
test('something new has a likeness, an icon and a swap, both ways', () => {
  for (const [name, id] of [['Goats cheese', 'feta'], ['Gruyère', 'cheddar'], ['Labneh', 'yogurt'], ['Sea bass', 'white_fish'], ['Pecans', 'walnuts'], ['Swiss chard', 'spinach'], ['Pancetta', 'turkey_bacon']] as const) assert.equal(closest(name, known)?.id, id, name);
  for (const name of ['Ice cream', 'Onion soup mix', 'Cream soda', 'Hoisin sauce', 'Mystery']) assert.equal(closest(name, known), undefined, name);
  for (const name of ['Pineapple', 'Hoisin sauce', 'Mystery', 'Gruyère', '']) assert.match(suggestIcon(name), /^(?:art|emoji|jar):/);
  const gouda = mine('Smoked gouda', ['dairy']);
  const recipe: Recipe = { id: 'x', custom: true, title: 'X', blurb: '', cuisine: 'Other', minutes: 10, servings: 2, base: '#fff', steps: [{ text: 'Melt the {my_Smoked gouda+=gouda}.' }], lines: [{ id: gouda.id, qty: 100, unit: 'g', role: 'core', job: 'main' }] };
  const all = { ...bundledCatalog, ingredients: [...known, gouda], recipes: [...bundledCatalog.recipes, recipe] };
  const e = createEngine({ ...all, substitutions: [...all.substitutions, ...kinSwaps(all)] });
  const used = (r: Recipe, pantry: string[], prefs = defaultPreferences) => e.resolve(r, pantry, prefs).lines[0]!.amounts.map((a) => a.id);
  assert.deepEqual(used(recipe, ['cheddar']), ['cheddar']);
  assert.deepEqual(used(recipe, [gouda.id, 'cheddar']), [gouda.id]);
  const omelette = e.recipe('quesadillas')!;
  const cheese = e.resolve(omelette, ['tortillas', 'beans', gouda.id], defaultPreferences).lines.find((l) => l.line.id === 'cheddar')!;
  assert.deepEqual(cheese.amounts.map((a) => a.id), [gouda.id]);
  // What someone can't eat is never offered, however alike it is.
  for (const s of kinSwaps(all).filter((x) => x.for === gouda.id)) assert.ok(!e.resolve(recipe, ['cheddar', 'mozzarella'], { ...defaultPreferences, avoidGroups: ['dairy'] }).lines[0]!.options.some((o) => o.sub.id === s.id));
});

test('protein, carbs and fat agree with the calories', () => {
  // Fiber, acids and alcohol give fewer calories than their weight says.
  const less = new Set(['lemon', 'lime', 'vinegar', 'baking_powder', 'cocoa', 'yeast', 'vanilla', 'thyme', 'bay_leaf', 'cayenne']);
  for (const i of known) {
    const m = macrosPer100(i);
    assert.ok(m, i.id);
    assert.ok(m.protein + m.carbs + m.fat <= 101, i.id);
    const sum = 4 * m.protein + 4 * m.carbs + 9 * m.fat;
    if (!less.has(i.id) && i.category !== 'spices') assert.ok(Math.abs(sum - kcalPer100(i)!) <= Math.max(15, kcalPer100(i)! * 0.2), `${i.id}: ${sum} and ${kcalPer100(i)}`);
  }
  assert.equal(macroText(macrosIn(engine.ingredient('egg'), { qty: 2, unit: 'pcs' })!), 'Protein 13 g, carbs 1 g, fat 10 g');
  const all = known.map((i) => i.id);
  for (const r of bundledCatalog.recipes) { const m = macrosOf(engine.resolve(r, all, defaultPreferences), engine); assert.ok(m && m.protein < 90 && m.fat < 90, r.id); }
});

test('the calendar puts each day under the right weekday', () => {
  // 1 January 2027 is a Friday.
  assert.deepEqual(monthGrid('2027-01')[0], [null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.deepEqual(monthGrid('2027-01', 5)[1]!.indexOf('2027-01-02'), 0);
  assert.equal(monthGrid('2028-02').flat().filter(Boolean).length, 29);
  for (let m = 1; m <= 12; m += 1) for (const first of [0, 5]) { const w = monthGrid(`2027-${String(m).padStart(2, '0')}`, first); assert.ok(w.every((x) => x.length === 7) && w[0]!.some(Boolean) && w.at(-1)!.some(Boolean)); }
  assert.equal(monthText('2027-01'), 'January 2027');
});

test('a swap for something counted in someone’s own recipe goes by weight', () => {
  const recipe: Recipe = { id: 'y', custom: true, title: 'Y', blurb: '', cuisine: 'Other', minutes: 10, servings: 4, base: '#fff', steps: [{ text: 'Fry it.' }], lines: [{ id: 'chicken', qty: 4, unit: 'pcs', role: 'core', job: 'main' }] };
  const of = (home: string[]) => createEngine({ ...bundledCatalog, recipes: [...bundledCatalog.recipes, recipe] }).resolve(recipe, home, defaultPreferences).lines[0]!.amounts.map((a) => [a.id, a.qty, a.unit]);
  assert.deepEqual(of(['chicken']), [['chicken', 4, 'pcs']]);
  const [id, qty, unit] = of(['mushroom'])[0]!;
  assert.deepEqual([id, unit], ['mushroom', 'g']);
  assert.ok((qty as number) === 600, String(qty));
});
