import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, buildRecipe, bundledCatalog as catalog, commandIn, spokenReply, createEngine, defaultPreferences as prefs, emptyDraft, type About, type Context, type Cooking } from '../src/index.ts';

const engine = createEngine(catalog);
const all = catalog.ingredients.map((i) => i.id);
const NOW = 1_000_000;
const min = (n: number) => NOW + n * 60_000;
const pot = (more: Partial<Cooking> = {}): Cooking => ({ recipeId: 'butter-chicken', step: 3, servings: 2, overrides: {}, timers: [], now: NOW, ...more });
const ask = (q: string, cooking: Cooking | undefined = pot(), more: Partial<Context> = {}) => answer(q, { engine, pantry: all, prefs, ...(cooking ? { cooking, recipeId: cooking.recipeId, step: cooking.step, servings: cooking.servings } : {}), ...more });

test('sets a timer of one’s own beside the step’s, or the step’s own when that is what was asked', () => {
  const own = ask('set a timer for 5 minutes');
  assert.deepEqual(own.timer, { set: 5, step: 3, own: true }); assert.equal(own.text, 'Timer set for 5 minutes.');
  const step = ask('set a timer for 10 minutes');
  assert.deepEqual(step.timer, { set: 10, step: 3, cue: { do: 'stir', every: engine.steps(engine.resolve(engine.recipe('butter-chicken')!, all, prefs, { servings: 2 }), prefs.steak)[3]!.cue!.every } });
  assert.equal(step.text, 'Timer set for 10 minutes, for step 4.');
  assert.deepEqual(ask('start the timer').timer, step.timer);
  assert.deepEqual(ask('start the timer', pot(), { prefs: { ...prefs, reminders: false } }).timer, { set: 10, step: 3 });
  const busy = pot({ timers: [{ step: 3, end: min(4), minutes: 10 }] });
  assert.equal(ask('start the timer', busy).timer, undefined); assert.match(ask('start the timer', busy).text, /already running\. 4 minutes left/);
  assert.deepEqual(ask('set a timer for 10 minutes', busy).timer, { set: 10, step: 3, own: true }, 'never replaces one that runs');
  assert.deepEqual(ask('اضبط مؤقت ٥ دقائق').timer, { set: 5, step: 3, own: true });
});

test('asks how long when it can’t know, and understands the answer', () => {
  const at = pot({ step: 5 });
  const q = ask('set a timer', at);
  assert.equal(q.timer, undefined); assert.equal(q.text, 'For how long?'); assert.ok(q.ask!.includes('10 minutes'));
  assert.deepEqual(ask('10 minutes', at, { about: q.about }).timer, { set: 10, step: 5, own: true });
  assert.equal(ask('10 minutes', at).timer, undefined);
  assert.match(ask('set a timer for 20 hours').text, /12 hours/); assert.match(ask('set a timer for 2 seconds').text, /12 hours/);
});

test('says how long is left, for every timer', () => {
  assert.match(ask('how long is left').text, /^No timer is running/);
  const r = ask('how long is left?', pot({ timers: [{ step: 3, end: NOW + 250_000, minutes: 10 }, { step: 3, end: min(65), minutes: 90, own: true }, { step: 1, end: NOW - 1000, minutes: 8 }] }));
  assert.equal(r.text, 'Step 4: 4 min 10 s left\nYour 1 h 30 min timer: 1 h 5 min left\nStep 2: time’s up');
  assert.equal(r.timer, undefined);
});

test('stops the one that is meant, and asks when it isn’t clear', () => {
  const a = { step: 3, end: min(4), minutes: 10 }; const b = { step: 3, end: min(2), minutes: 5, own: true as const }; const rung = { step: 1, end: NOW - 1000, minutes: 8 };
  const ref = ({ step, end }: { step: number; end: number }) => ({ step, end });
  assert.deepEqual(ask('stop the timer', pot({ timers: [a] })).timer, { stop: [ref(a)] });
  assert.deepEqual(ask('stop', pot({ timers: [a, b, rung] })).timer, { stop: [ref(rung)] }, 'the one that rings');
  const two = ask('stop the timer', pot({ timers: [a, b] }));
  assert.match(ask('how long is left', pot({ timers: [{ step: 3, end: NOW + 250_000, minutes: 10 }, { step: 3, end: NOW + 300_000, minutes: 5, own: true }] })).text, /^Your 5 minute timer: /m);
  assert.equal(two.timer, undefined); assert.deepEqual(two.ask, ['Stop the step 4 timer', 'Stop the 5 minute timer', 'Stop all timers']);
  assert.deepEqual(two.ask!.map((q) => ask(q, pot({ timers: [a, b] })).timer), [{ stop: [ref(a)] }, { stop: [ref(b)] }, { stop: [ref(a), ref(b)] }]);
  assert.deepEqual(ask('5 more minutes', pot({ timers: [a] })).timer, { add: 5, to: ref(a) }); assert.match(ask('5 more minutes', pot({ timers: [a] })).text, /9 minutes left/);
  assert.match(ask('5 more minutes', pot({ timers: [a, rung] })).text, /5 minutes left/, 'one that rang starts from now');
  const more = ask('add 5 minutes', pot({ timers: [a, b] }));
  assert.deepEqual(more.ask!.map((q) => ask(q, pot({ timers: [a, b] })).timer), [{ add: 5, to: ref(a) }, { add: 5, to: ref(b) }]);
  assert.equal(ask('5 more minutes', pot()).timer, undefined);
});

test('without a dish on the stove it explains where timers are', () => {
  const r = answer('set a timer for 10 minutes', { engine, pantry: all, prefs });
  assert.equal(r.timer, undefined); assert.match(r.text, /Start cooking/);
  assert.match(answer('how do timers work', { engine, pantry: all, prefs }).text, /several timers can run at once/);
});

test('“I have no cream” offers the swaps of this dish as buttons', () => {
  const r = ask('I have no cream');
  assert.ok(r.swaps!.length >= 2); assert.ok(r.swaps!.every((s) => s.line === 'cream' && s.recipeId === 'butter-chicken' && /^Use /.test(s.label)));
  for (const q of ['je n’ai pas de crème', 'ما عندي كريمة', 'I ran out of cream', 'what can I use instead of cream?']) assert.deepEqual(ask(q).swaps, r.swaps, q);
  // Already swapped, and that one has run out too.
  const line = engine.resolve(engine.recipe('butter-chicken')!, all, prefs).lines.find((l) => l.line.id === 'cream')!;
  const used = line.options[0]!.sub;
  const again = ask(`I have no ${engine.ingredient(used.use[0]!.id).many}`, pot({ overrides: { cream: used.id } }));
  assert.ok(again.swaps!.length && again.swaps!.every((s) => s.line === 'cream' && s.sub !== used.id));
  // Only for the dish that is being cooked.
  assert.equal(answer('I have no cream', { engine, pantry: all, prefs, recipeId: 'butter-chicken' }).swaps, undefined);
  const both = ask('I have no cream or butter');
  assert.ok(both.swaps!.length && both.swaps!.every((s) => !/butter/.test(s.label)), 'not with the other thing that ran out'); assert.deepEqual(both.ask, ['What can I use instead of butter?']);
});

test('a swap never goes against a diet or an allergy, whatever the language', () => {
  const free = (sub: string, p: typeof prefs) => catalog.substitutions.find((s) => s.id === sub)!.use.every((u) => engine.allowed(u.id, p));
  for (const r of catalog.recipes) for (const p of [{ ...prefs, diets: ['vegan' as const] }, { ...prefs, diets: ['dairy-free' as const, 'nut-free' as const] }]) for (const l of r.lines) {
    const got = ask(`I have no ${engine.ingredient(l.id).many}`, pot({ recipeId: r.id, step: 0 }), { prefs: p });
    for (const s of got.swaps ?? []) assert.ok(free(s.sub, p), `${r.id} ${s.sub}`);
  }
  let about: About | undefined;
  for (const q of ['عندي حساسية من الألبان', 'ما عندي كريمة']) { const r = ask(q, pot(), about ? { about } : {}); about = r.about; for (const s of r.swaps ?? []) assert.ok(free(s.sub, { ...prefs, diets: ['dairy-free'] }), s.sub); }
  assert.equal(about?.without?.allergic, true);
});

test('a food it doesn’t know gets no answer about another one', () => {
  const r = ask('I have no dragonfruit powder', pot(), { about: { recipeId: 'butter-chicken', ingredientId: 'egg', topic: 'swap' } });
  assert.doesNotMatch(r.text, /egg/i); assert.match(r.text, /don’t know/); assert.equal(r.swaps, undefined);
  assert.equal(r.lost, true); assert.equal(ask('I have no idea', pot(), { about: { ingredientId: 'egg', topic: 'swap' } }).lost, true);
  for (const q of ['ماذا أطبخ بدون شيء غريب', 'ما الطقس اليوم']) assert.match(ask(q).text, /didn’t get that/);
  assert.match(ask('عندي حساسية من شيء غريب').text, /Preferences/);
});

test('says what to have ready meanwhile, with the amounts of this dish', () => {
  const r = ask('what can I do meanwhile', pot({ recipeId: 'lentil-soup', servings: 2 }));
  assert.equal(r.text, 'Have ready for step 6:\n• 1/2 lemon\n• 2 slices bread');
  assert.equal(ask('ماذا أحضر الآن؟', pot({ recipeId: 'lentil-soup' })).text, r.text); assert.equal(ask('en attendant, que faire ?', pot({ recipeId: 'lentil-soup' })).text, r.text);
  assert.match(ask('what can I prepare while it simmers', pot({ recipeId: 'koshari', step: 1 })).text, /^You can start step 3 now\./);
  assert.match(ask('what can I do meanwhile', pot({ step: 5 })).text, /^Nothing to prepare/);
  assert.match(answer('what can I do meanwhile', { engine, pantry: all, prefs }).text, /Start cooking/);
});

test('reads the steps with the swaps in use', () => {
  const line = engine.resolve(engine.recipe('butter-chicken')!, all, prefs).lines.find((l) => l.line.id === 'cream')!;
  const sub = line.options[0]!.sub;
  assert.match(ask('next step', pot({ step: 4, overrides: { cream: sub.id } })).text, new RegExp(engine.ingredient(sub.use[0]!.id).many, 'i'));
});

test('a recipe someone added gets timers and hints too', () => {
  const { recipe, ingredients } = buildRecipe({ ...emptyDraft, title: 'My rice', ingredients: '200 g rice\n1 lemon', steps: 'Boil the rice for 12 minutes.\nSqueeze the lemon over it.' }, engine, 'own_r');
  const mine = createEngine({ ...catalog, ingredients: [...catalog.ingredients, ...ingredients], recipes: [...catalog.recipes, recipe] });
  const at = pot({ recipeId: 'own_r', step: 0 });
  assert.deepEqual(ask('start the timer', at, { engine: mine }).timer, { set: 12, step: 0 }); assert.match(ask('meanwhile?', at, { engine: mine }).text, /step 2:\n• 1 lemon/);
});

test('an answer read aloud has no signs in it, and says where to choose', () => {
  assert.equal(spokenReply(ask('I have no cream')), 'Instead of cream in Butter chicken, you can use milk and butter, or yogurt, or coconut milk. Open the helper to see the amounts and choose.');
  assert.equal(spokenReply(ask('how long is left', pot({ timers: [{ step: 3, end: NOW + 250_000, minutes: 10 }, { step: 3, end: min(65), minutes: 90, own: true }] }))), 'Step 4: 4 minutes 10 seconds left. Your 1 hour 30 minutes timer: 1 hour 5 minutes left.');
  assert.doesNotMatch(spokenReply(ask('what can I do meanwhile', pot({ recipeId: 'lentil-soup' }))), /•|\n/);
});

test('voice: clear requests are passed on, kitchen talk isn’t', () => {
  for (const q of ['set a timer for ten minutes', 'okay how long is left', 'start the timer', 'stop the timer', 'I have no cream', 'I’m out of milk', 'we ran out of eggs', 'what can I do meanwhile']) assert.ok(typeof commandIn(q) === 'object', q);
  for (const q of ['stop', 'five more minutes', 'I have no idea what you mean by that my friend', 'set the table', 'the timer is annoying', 'I have no', 'meanwhile in Paris it rains', 'wait ten minutes']) assert.equal(commandIn(q), null, q);
});
