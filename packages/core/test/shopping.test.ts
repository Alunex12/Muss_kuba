import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addToList, bundledCatalog, createEngine, dishesOf, lineOf, listAsText, totalOf, withRecent, type ToBuy } from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const [a, b] = engine.catalog.recipes.map((r) => r.id) as [string, string];
const line = (list: ToBuy[], id: string) => lineOf(list.find((x) => x.id === id)!, engine);

test('two dishes that need the same thing make one line with one total', () => {
  let list = addToList([], a, [{ id: 'rice', qty: 200, unit: 'g' }, { id: 'onion', qty: 1, unit: 'pcs' }]);
  list = addToList(list, b, [{ id: 'rice', qty: 150, unit: 'g' }, { id: 'onion', qty: 0.5, unit: 'pcs' }]);
  assert.equal(list.length, 2);
  assert.deepEqual(totalOf(list[0]!), [{ qty: 350, unit: 'g' }]);
  assert.match(line(list, 'onion'), /^2 onions$/, 'nobody can buy one and a half');
  assert.equal(dishesOf(list[0]!, engine).length, 2);
});

test('adding a dish again replaces what it needed, and drops what it no longer needs', () => {
  let list = addToList([], a, [{ id: 'egg', qty: 2, unit: 'pcs' }, { id: 'rice', qty: 100, unit: 'g' }]);
  list = addToList(list, a, [{ id: 'egg', qty: 4, unit: 'pcs' }]);
  assert.deepEqual(list.map((x) => x.id), ['egg']);
  assert.deepEqual(totalOf(list[0]!), [{ qty: 4, unit: 'pcs' }]);
});

test('the same ingredient twice in one dish is added up', () => {
  assert.deepEqual(totalOf(addToList([], a, [{ id: 'egg', qty: 2, unit: 'pcs' }, { id: 'egg', qty: 1, unit: 'pcs' }])[0]!), [{ qty: 3, unit: 'pcs' }]);
});

test('amounts that can’t be compared stay side by side, and nothing is lost', () => {
  const list = addToList(addToList([], a, [{ id: 'chickpeas', qty: 1, unit: 'can' }]), b, [{ id: 'chickpeas', qty: 200, unit: 'g' }]);
  const all = totalOf(list[0]!);
  if (all.length === 2) assert.match(line(list, 'chickpeas'), / and /); else assert.equal(all.length, 1);
  assert.doesNotMatch(line(list, 'chickpeas'), /canned|undefined|NaN/);
});

test('an amount of nothing, “to taste”, shows just the name', () => {
  assert.equal(line(addToList([], a, [{ id: 'rice', qty: 0, unit: 'g' }]), 'rice'), engine.ingredient('rice').many);
});

test('something ticked off that another dish needs is to buy again', () => {
  const ticked = addToList([], a, [{ id: 'egg', qty: 2, unit: 'pcs' }]).map((x) => ({ ...x, done: true }));
  assert.equal(addToList(ticked, b, [{ id: 'egg', qty: 1, unit: 'pcs' }])[0]!.done, false);
  assert.equal(addToList(ticked, b, [{ id: 'rice', qty: 50, unit: 'g' }])[0]!.done, true, 'other things keep their tick');
});

test('the shared text leaves out what is ticked off', () => {
  const list = addToList([], a, [{ id: 'egg', qty: 2, unit: 'pcs' }, { id: 'rice', qty: 200, unit: 'g' }]).map((x) => ({ ...x, done: x.id === 'egg' }));
  const text = listAsText(list, engine);
  assert.match(text, /^Shopping list\n• 200 g /); assert.doesNotMatch(text, /egg/);
});

test('every dish in the app can go on the list and reads normally', () => {
  for (const r of engine.catalog.recipes) {
    const need = engine.resolve(r, [], { diets: [], avoid: [], staples: [], servings: 3 } as never, { servings: 3 }).missing.flatMap((l) => l.amounts);
    for (const x of addToList([], r.id, need)) assert.doesNotMatch(lineOf(x, engine), /undefined|NaN|^ | {2}|[½⅓¼]|\d\.\d{3}/, `${r.title}: ${lineOf(x, engine)}`);
  }
});

test('recently used: the latest comes first, what is on screen stays put, and it doesn’t grow forever', () => {
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  assert.deepEqual(withRecent(eight, 'b', 4), eight);
  assert.equal(withRecent(eight, 'g', 4)[0], 'g');
  assert.equal(new Set(withRecent(eight, 'g', 4)).size, 8);
  assert.equal(withRecent(Array.from({ length: 12 }, (_, i) => `x${i}`), 'new').length, 12);
});
