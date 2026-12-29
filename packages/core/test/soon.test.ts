import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addToList, answer, bundledCatalog as catalog, createEngine, dayOf, daysUntil, defaultPreferences as prefs, isDay, readKitchen, soonBadge, soonIn, soonText, urgency, whyDish, writeShopping } from '../src/index.ts';

const engine = createEngine(catalog);
const today = '2026-12-30';
const home = ['egg', 'rice', 'onion', 'garlic', 'pasta', 'canned_tomatoes', 'mushroom', 'spinach', 'cream', 'parmesan', 'chicken', 'bell_pepper', 'carrot', 'soy_sauce', 'cumin', 'red_lentils', 'butter', 'stock', 'paprika'].filter((id) => catalog.ingredients.some((i) => i.id === id));

test('days: across a new year, a leap day and the clock change, and nothing that is no date', () => {
  assert.equal(addDays(today, 3), '2027-01-02'); assert.equal(addDays('2027-01-01', -1), '2026-12-31'); assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysUntil('2027-01-02', today), 3); assert.equal(daysUntil('2027-03-29', '2027-03-27'), 2);
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  for (const bad of ['2026-02-31', '2026-13-01', '30/12/2026', '', null, 5, '2026-1-1']) assert.equal(isDay(bad), false, String(bad));
});

test('what it says on the screen and on the badge', () => {
  for (const [n, text, badge] of [[-1, 'Past your date', 'Past'], [0, 'Use today', 'Today'], [1, 'Use by tomorrow', '1 day'], [5, '5 days left', '5 days']] as const) { assert.equal(soonText(addDays(today, n), today), text); assert.equal(soonBadge(addDays(today, n), today), badge); }
  assert.equal(soonText('', today), 'Use soon');
});

test('dishes that use it come first, but never before a dish that can be cooked now', () => {
  let moved = 0;
  for (const id of home) {
    const urgent = urgency({ [id]: addDays(today, 1) }, today);
    const plain = engine.suggest(home, prefs, { limit: 80 });
    const list = engine.suggest(home, prefs, { limit: 80, urgent });
    assert.deepEqual(new Set(list.map((r) => r.recipe.id)), new Set(plain.map((r) => r.recipe.id)), 'nothing appears or disappears');
    for (const part of [list.filter((r) => !r.missing.length), list.filter((r) => r.missing.length)]) { const uses = part.map((r) => soonIn(r, urgent).length > 0); assert.deepEqual(uses, [...uses].sort((a, b) => Number(b) - Number(a)), id); }
    const ready = list.map((r) => r.missing.length === 0); assert.deepEqual(ready, [...ready].sort((a, b) => Number(b) - Number(a)));
    if (list[0]!.recipe.id !== plain[0]!.recipe.id) moved++;
  }
  assert.ok(moved > 3, String(moved));
});

test('past its date, or more than a week away, moves nothing up', () => {
  assert.deepEqual(urgency({ egg: addDays(today, -1), rice: addDays(today, 8) }, today), {});
  const u = urgency({ egg: addDays(today, 0), rice: addDays(today, 6), onion: '' }, today);
  assert.ok(u.egg! > u.onion! && u.onion! > u.rice!);
  const past = urgency({ mushroom: addDays(today, -1) }, today);
  assert.deepEqual(engine.suggest(home, prefs, { urgent: past }).map((r) => r.recipe.id), engine.suggest(home, prefs).map((r) => r.recipe.id));
});

test('why this dish: counts what is really used, names what has to be finished, and reads normally for every dish', () => {
  const of = (id: string, pantry: string[], urgent = {}) => whyDish(engine.resolve(engine.recipe(id)!, pantry, prefs), engine, pantry, prefs.staples, urgent);
  const lines = engine.recipe('tomato-pasta')!.lines.filter((l) => !prefs.staples.includes(l.id));
  assert.equal(of('tomato-pasta', lines.map((l) => l.id)), `Uses ${lines.length} things you have`);
  assert.equal(of('tomato-pasta', []), '');
  assert.match(of('mushroom-pasta', home, urgency({ mushroom: '' }, today)), /^Helps finish your mushrooms, uses \d+ more things$/);
  assert.doesNotMatch(of('mushroom-pasta', home, urgency({ mushroom: addDays(today, -2) }, today)), /finish/);
  let swaps = 0;
  for (const r of engine.suggest(home, prefs, { limit: 80 })) { const w = whyDish(r, engine, home, prefs.staples); assert.match(w, /^Uses (?:1 thing|\d+ things) you have(?:, (?:1 swap|\d+ swaps))?$/, r.recipe.id); assert.equal(/swap/.test(w), r.swaps.length > 0); if (r.swaps.length) swaps++; }
  assert.ok(swaps > 0);
});

test('helper: “what should I use first?”', () => {
  const ask = (q: string, soon = {}, about = {}) => answer(q, { engine, pantry: home, prefs, soon, today, about });
  const r = ask('What should I use first?', { mushroom: addDays(today, 1), egg: addDays(today, -1), tofu: '' });
  assert.match(r.text, /Mushrooms?: use by tomorrow/); assert.match(r.text, /Eggs?: past your date, so check it/); assert.doesNotMatch(r.text, /[Tt]ofu/, 'not in the kitchen any more');
  for (const d of r.dishes!) assert.ok(engine.resolve(engine.recipe(d.id)!, home, prefs).lines.some((l) => l.amounts.some((a) => a.id === 'mushroom')), d.id);
  assert.match(ask('what is expiring').text, /Use it soon/); assert.equal(ask('my spinach goes off tomorrow').act?.kind, 'open');
  const allergic = answer('I am allergic to eggs, what can I cook?', { engine, pantry: home, prefs });
  for (const d of ask('what should I use up?', { mushroom: '' }, allergic.about).dishes ?? []) assert.ok(!engine.resolve(engine.recipe(d.id)!, home, { ...prefs, avoidGroups: ['egg'] }).blocked);
});

test('exchange with another app: reads by id or name, keeps the earliest date, and never guesses', () => {
  const got = readKitchen({ format: 'musskuba-kitchen', version: 1, extra: true, items: [{ name: 'Eggs', useBy: '2027-01-05' }, { id: 'egg', name: 'œufs', useBy: '2027-01-02' }, { name: 'Rice', useBy: 'soon' }, { name: 'Dish soap' }, null, { name: ' ' }] }, engine)!;
  assert.deepEqual(got, { pantry: ['egg', 'rice'], soon: { egg: '2027-01-02' }, unknown: ['Dish soap'] });
  for (const bad of [null, 'x', [], {}, { format: 'musskuba-kitchen', version: 2, items: [] }, { format: 'other', version: 1, items: [] }]) assert.equal(readKitchen(bad, engine), null);
  const list = addToList([], 'shakshuka', [{ id: 'egg', qty: 4, unit: 'pcs' }, { id: 'rice', qty: 200, unit: 'g' }]).map((x) => ({ ...x, done: x.id === 'rice' }));
  assert.deepEqual(JSON.parse(JSON.stringify(writeShopping(list, engine))), { format: 'musskuba-shopping', version: 1, items: [{ id: 'egg', name: engine.ingredient('egg').name, amounts: [{ qty: 4, unit: 'pcs' }], for: [engine.recipe('shakshuka')!.title] }] });
});
