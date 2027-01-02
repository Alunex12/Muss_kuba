import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { answer, bundledCatalog as catalog, createEngine, defaultPreferences, starters, type About, type Context, type Cooking, type Reply } from '@musskuba/core';
import { helperVoice } from '../src/i18n/helper.ts';
import { notes } from '../src/i18n/notes.ts';

const engine = createEngine(catalog);
const all = catalog.ingredients.map((i) => i.id);
const few = ['egg', 'onion', 'rice', 'butter', 'yogurt', 'chickpeas'];
const plain = (t: string) => t.replace(/[\u2066\u2069]/g, '');
const min = 60_000;
const timers = [{ step: 3, end: 250_000, minutes: 10 }, { step: 2, end: 65 * min, minutes: 90, own: true as const }, { step: 1, end: -1, minutes: 8 }];
const pots: (Cooking | undefined)[] = [undefined, ...[[], timers.slice(0, 1), timers.slice(1, 2), timers.slice(0, 2), timers].map((t) => ({ recipeId: 'butter-chicken', step: 3, servings: 2, overrides: {}, timers: t, now: 0 })), { recipeId: 'koshari', step: 1, servings: 2, overrides: {}, timers: [], now: 0 }, { recipeId: 'lentil-soup', step: 5, servings: 2, overrides: {}, timers: [], now: 0 }];

/** Everything the app itself writes. A recipe's own steps and its line about the dish are content, and stay as they were written. */
const content = new Set(catalog.recipes.flatMap((r) => [all, few].flatMap((home) => [1, 2, 4, 6].flatMap((servings) => engine.steps(engine.resolve(r, home, defaultPreferences, { servings }), defaultPreferences.steak).map((s) => s.text)))));
const missed = { fr: new Set<string>(), ar: new Set<string>() };
const say = { fr: helperVoice('fr', (t) => { if (!content.has(t)) missed.fr.add(t); }), ar: helperVoice('ar', (t) => { if (!content.has(t)) missed.ar.add(t); }) };
const check = (r: Reply) => { for (const t of [r.text, ...(r.ask ?? []), ...(r.dishes ?? []).map((d) => d.note), ...(r.act ? [r.act.label] : []), ...(r.swaps ?? []).map((s) => s.label)]) {
  say.fr(t);
  for (const line of say.ar(t).split('\n')) {
    // What the recipe says itself is marked, so that it keeps its own direction.
    const left = line.replace(/\u2066[^\u2069]*\u2069/g, '').replace(/“[^”]*”|Muss Kuba|TikTok|Instagram|Pinterest/g, '');
    if (/[A-Za-z]{2}/.test(left)) missed.ar.add(`half: ${line}`);
  }
} };
const ask = (q: string, more: Partial<Context> = {}) => { const r = answer(q, { engine, pantry: few, prefs: defaultPreferences, today: '2027-01-02', ...more }); check(r); return r; };
const clear = () => { const out = [...missed.fr, ...[...missed.ar].filter((t) => !missed.fr.has(t))]; missed.fr.clear(); missed.ar.clear(); return out; };

test('every answer about timers, swaps and what to do meanwhile is in French and Arabic', () => {
  for (const cooking of pots) for (const q of ['set a timer', 'set a timer for 10 minutes', 'set a timer for 7 minutes', 'set a timer for 1h30', 'set a timer for 90 seconds', 'set a timer for 30 hours', 'start the timer', 'how long is left', 'stop the timer', 'stop all timers', '5 more minutes', 'add 90 seconds', 'what can I do meanwhile', 'I have no cream', 'I have no dragonfruit', 'I have no salt']) ask(q, cooking ? { cooking, recipeId: cooking.recipeId, step: cooking.step, servings: 2 } : {});
  assert.deepEqual(clear(), []);
});
test('every swap of every dish, with its advice', () => {
  assert.equal(new Set(notes.map(([en]) => en)).size, notes.length);
  for (const s of catalog.substitutions) assert.ok(notes.some(([en]) => en === s.note), s.note);
  for (const r of catalog.recipes) for (const pantry of [all, few]) for (const l of r.lines) ask(`I have no ${engine.ingredient(l.id).many}`, { pantry, cooking: { recipeId: r.id, step: 0, servings: 3, overrides: {}, timers: [], now: 0 }, recipeId: r.id });
  for (const i of catalog.ingredients) ask(`what can I use instead of ${i.many}`);
  assert.deepEqual(clear(), []);
});
test('every other answer, and every question it offers', () => {
  const urgent = { soon: { egg: '2027-01-03', rice: '', yogurt: '2026-12-30', butter: '2027-01-09', onion: '2027-01-02' } };
  const queue: { q: string; about?: About }[] = [...starters, 'hi', 'thanks', '', 'aaaa', 'write a poem', 'shopping list', 'instagram', 'tiktok', 'pinterest', 'how do I add an ingredient', 'dark mode', 'how do I delete a recipe', 'where are my preferences', 'reminders', 'hands free', 'lock screen', 'how do timers work', 'favourites', 'is it offline', 'who are you', 'how long do eggs take', 'how do I know chicken is done', 'is beef done', 'is fish done', 'are shrimps done', 'is the egg safe', 'reheat leftovers', 'can I eat this past its date', 'pork chops', 'I am allergic to nuts', 'I am allergic to milk and fish', 'allergy', 'something without fish', 'no nuts', 'dinner without eggs or milk', 'without durian', 'vegan dinner', 'halal italian dinner', 'indian food', 'quick vegetarian dinner', 'what can I cook with eggs', 'what can I cook with salmon and rice under 15 minutes', 'what can I cook with saffron', 'which dishes contain nuts', 'which dishes contain shellfish', 'is peanut butter nut free', 'does shakshuka contain eggs', 'does shakshuka contain nuts', 'is shakshuka vegan', 'is shakshuka halal', 'is kofta halal', 'are eggs vegan', 'is rice vegan', 'pancakes without eggs', 'pancakes without fish', 'shakshuka without eggs', 'pancakes without dairy',
    'what is in my kitchen', 'I have eggs', 'I have salmon and honey', 'I used up the eggs', 'remove salmon', 'what am I missing for shakshuka', 'what am I missing for pancakes', 'pancakes for 6', 'how much flour in pancakes', 'how much salt in shakshuka', 'how many eggs in koshari', 'double the pancakes', 'how do I make shakshuka', 'how long does shakshuka take', 'how long does rice take', 'how do I cook a steak', 'steak rare', 'how do I make lasagna', 'what should I use first', 'what expires soon', 'shakshuka', 'kofta', '200 g flour in cups', '200 g flour in tbsp', 'how many ml in a cup', '180c in f', '350 f in celsius', 'one cup in grams', '1 cup eggs in grams', '2 lb in kg', '1 tsp in cups', 'eggs', 'garlic', 'mushrooms', 'how do I cook onions', 'I don’t know what to eat', ...catalog.ingredients.map((i) => i.many), ...catalog.ingredients.map((i) => `how long do ${i.many} take`), ...catalog.recipes.map((r) => r.title), ...catalog.recipes.map((r) => `what am I missing for ${r.title}`), ...catalog.recipes.map((r) => `${r.title} for 1`)].map((q) => ({ q }));
  const seen = new Set<string>();
  while (queue.length && seen.size < 1500) { const { q, about } = queue.shift()!; const key = `${q}|${about?.recipeId ?? ''}|${JSON.stringify(about?.mood ?? '')}`; if (seen.has(key)) continue; seen.add(key); const r = ask(q, { ...(about ? { about } : {}), ...urgent }); if (seen.size < 1200) for (const x of r.ask ?? []) queue.push({ q: x, about: r.about }); }
  for (const diets of [['vegan' as const], ['dairy-free' as const, 'gluten-free' as const]]) for (const r of catalog.recipes) for (const q of [`how do I make ${r.title}`, `what am I missing for ${r.title}`, 'next step']) ask(q, { prefs: { ...defaultPreferences, diets }, about: { recipeId: r.id, step: 0 } });
  for (const pantry of [[], all]) for (const q of ['what can I cook', 'vegan dinner', 'what is in my kitchen', 'what am I missing for pancakes', 'what should I use first']) ask(q, { pantry, ...(pantry.length ? urgent : {}) });
  assert.deepEqual(clear(), []);
});
test('nothing English is left in an Arabic answer but names and the recipe’s own words', () => {
  const line = (q: string, more: Partial<Context> = {}) => { const r = answer(q, { engine, pantry: few, prefs: defaultPreferences, ...more }); return [say.fr(r.text), plain(say.ar(r.text))]; };
  const cooking = pots[1]!;
  for (const q of ['set a timer for 5 minutes', 'I have no cream', 'what can I do meanwhile', 'start the timer']) { const [fr, ar] = line(q, { cooking, recipeId: cooking.recipeId }); assert.doesNotMatch(ar!, /[A-Za-z]{2}/, q); assert.doesNotMatch(fr!, /\b(?:the|for|you|with|and)\b/, q); }
  assert.deepEqual(line('set a timer for 5 minutes', { cooking }), ['Minuteur réglé sur 5 minutes.', 'ضُبط المؤقت على 5 دقائق.']);
  // A translated step is used, and one without a translation keeps its own words.
  const step = answer('next step', { engine, pantry: all, prefs: defaultPreferences, about: { recipeId: 'lentil-soup', step: 0 } }).text;
  assert.match(helperVoice('fr', undefined)(step, () => 'Faites chauffer.'), /^Étape 2 sur 6\. Faites chauffer\. \(8 minutes/); assert.match(say.fr(step), /^Étape 2 sur 6\. Warm/);
});

/** Someone who reads a question on a button may type it the next time. */
test('a question it offers is understood when it is typed in French or Arabic', () => {
  const cooking = { recipeId: 'butter-chicken', step: 3, servings: 2, overrides: {}, timers: [{ step: 3, end: 250_000, minutes: 10 }, { step: 3, end: 200_000, minutes: 5, own: true as const }], now: 0 };
  const run = (q: string) => { const { about: _, ...reply } = answer(q, { engine, pantry: few, prefs: defaultPreferences, cooking, recipeId: 'butter-chicken', step: 3, servings: 2 }); return reply; };
  const lost: string[] = [];
  for (const q of ['How long is left?', 'What can I do meanwhile?', 'Stop all timers', 'Stop the step 4 timer', 'Stop the 5 minute timer', 'Set a timer for 10 minutes', 'Start the timer', 'Add 5 minutes to step 4', 'Add 5 minutes to the 5 minute timer', 'What am I missing?', 'Show me the steps', 'Next step', 'What can I use instead of cream?', 'What can I cook without eggs?', 'What can I cook?', 'Something under 20 minutes', 'How do I add a recipe?', 'Guess what I’m in the mood for', 'Something else', 'Something without cream']) {
    for (const lang of ['fr', 'ar'] as const) { const typed = helperVoice(lang)(q); if (!isDeepStrictEqual(run(typed), run(q))) lost.push(`${q}: ${typed}`); }
  }
  assert.deepEqual(lost, []);
});
