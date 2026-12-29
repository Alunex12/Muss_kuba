import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog as catalog, commandIn, createEngine, defaultPreferences as prefs, speakable, spokenStep } from '../src/index.ts';

test('voice commands: the usual ways to say them', () => {
  for (const q of ['next', 'Next.', 'next step', 'okay next', 'Next, please', 'next next', 'continue']) assert.equal(commandIn(q), 'next', q);
  for (const q of ['repeat', 'repeat that', 'say that again', 'again', 'read it again', 'Repeat the step']) assert.equal(commandIn(q), 'repeat', q);
  for (const q of ['back', 'go back', 'previous step', 'Previous', 'okay go back please']) assert.equal(commandIn(q), 'back', q);
});
test('voice commands: ordinary kitchen talk turns no pages', () => {
  for (const q of ['', 'next week we go to Paris', 'put it back in the fridge', 'who is next', 'I will be right back', 'what comes next', 'not again', 'again with the onions', 'pass me the salt', 'context', 'the back of the pan', 'no', 'yes']) assert.equal(commandIn(q), null, q);
});
test('amounts are read like a person would', () => {
  for (const [a, b] of [['1 1/2 tsp salt', '1 and a half teaspoons salt'], ['1/2 tsp cumin', 'half a teaspoon cumin'], ['63 °C', '63 degrees'], ['2.5 cm', '2.5 centimeters'], ['1 min', '1 minute'], ['250 g', '250 grams'], ['1/2 lemon', 'half lemon'], ['10-15 min', '10 to 15 minutes']] as const) assert.equal(speakable(a), b);
});
test('every step of every dish reads without symbols, abbreviations or gaps', () => {
  const engine = createEngine(catalog); const all = catalog.ingredients.map((i) => i.id);
  for (const r of catalog.recipes) for (const pantry of [all, []]) { const steps = engine.steps(engine.resolve(r, pantry, prefs, { servings: 3 })); steps.forEach((s, i) => { const t = spokenStep(s, i, steps.length); assert.match(t, new RegExp(`^Step ${i + 1} of ${steps.length}\\. `)); assert.doesNotMatch(t, /\d ?(?:g|ml|tsp|tbsp|kg|min|cm)\b|\d\/\d|°|[{}[\]|<>~]|undefined| {2}|\.\./, `${r.id}: ${t}`); assert.ok(t.length < 1500); }); }
});
