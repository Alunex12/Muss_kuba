import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, bundledCatalog as catalog, cookedAs, createEngine, cueIn, cueText, defaultPreferences as prefs, doneness, feelsOf, hasFeel, MOOD_ASK, moodAnswer, SAFE_STEAK, steakWarning, type About, type Preferences, type Recipe } from '../src/index.ts';

const engine = createEngine(catalog);
const everything = catalog.ingredients.map((i) => i.id);
const steaks = catalog.recipes.filter((r) => r.steak);
const ask = (q: string, about?: About, p: Preferences = prefs, pantry = everything, seed = 1) => answer(q, { engine, pantry, prefs: p, seed, ...(about ? { about } : {}) });

test('steak dishes follow the choice: time, temperature, look and when to turn', () => {
  assert.ok(steaks.length >= 2);
  for (const r of steaks) for (const d of doneness) {
    const s = engine.steps(engine.resolve(r, everything, prefs), d.id);
    const text = s.map((x) => x.text).join(' ');
    assert.match(text, new RegExp(`${d.side} minutes on each side for ${d.name}`)); assert.match(text, new RegExp(`${d.off} °C`)); assert.ok(text.includes(d.look)); assert.doesNotMatch(text, /[<>]/);
    const sear = s.find((x) => x.minutes === d.side * 2)!;
    assert.deepEqual(sear.cue, { do: 'turn', every: d.side, once: true });
  }
});

test('nobody who hasn’t chosen gets a steak below the safe minimum, and lower choices always carry the warning', () => {
  assert.ok(cookedAs(undefined).off >= SAFE_STEAK); assert.ok(cookedAs('raw').off >= SAFE_STEAK);
  for (const d of doneness) assert.equal(steakWarning(d) !== '', d.off < SAFE_STEAK, d.id);
  for (const q of ['how long for a medium rare steak', 'steak, rare', 'how do I cook a steak medium', 'Steak, medium']) assert.match(ask(q).text, /below 63 °C/, q);
  assert.doesNotMatch(ask('how long do I cook a steak').text, /below/);
  assert.match(ask('how long do I cook a steak', undefined, { ...prefs, steak: 'rare' }).text, /For rare.*\n.*below 63/s);
  for (const q of ['steak bien cuit', 'Steak, well done']) assert.match(ask(q).text, /69 °C/);
});

test('nothing stands in for a whole steak, and vegetarians never see one', () => {
  for (const r of steaks) {
    const d = engine.resolve(r, ['chicken', 'tofu', 'mushroom'], prefs);
    assert.ok(d.missing.some((l) => l.line.id === 'steak' && !l.options.length));
    assert.equal(engine.resolve(r, everything, { ...prefs, diets: ['vegetarian'] }).blocked, true);
  }
  assert.ok(engine.resolve(engine.recipe('steak-broccoli')!, ['chicken'], prefs).lines[0]!.options.length, 'the stir-fry still takes swaps');
});

test('reminders fit inside their timer', () => {
  let n = 0;
  for (const r of catalog.recipes) for (const s of engine.steps(engine.resolve(r, everything, prefs))) if (s.cue) { n++; assert.ok(s.minutes && s.cue.every < s.minutes, `${r.id}: ${s.text}`); assert.doesNotMatch(cueText(s.cue), /undefined|NaN/); }
  assert.ok(n > 60, String(n));
});

test('a timed step that says to turn once or keep stirring now and then has a reminder', () => {
  for (const r of catalog.recipes) engine.steps(engine.resolve(r, everything, prefs)).forEach((s, i) => {
    if (s.minutes && s.minutes > 2 && /turning once|turn(?:ing)? halfway|stirring (?:often|now)/i.test(s.text) && !s.cue) assert.fail(`${r.id} ${i}: ${s.text}`);
  });
});

test('reminders for recipes people add come only from clear words', () => {
  const at = (t: string, m = 10) => { const c = cueIn(t, m); return c ? cueText(c) : ''; };
  assert.equal(at('Fry 10 minutes, turning once.'), 'Turn over after 5 min');
  assert.equal(at('Bake for 15 minutes, flip them halfway.', 15), 'Turn over after 7 1/2 min');
  assert.equal(at('Simmer for 20 minutes, stirring occasionally.', 20), 'Stir every 5 min');
  assert.equal(at('Cook 10 minutes, stirring often.'), 'Stir every 2 min');
  assert.equal(at('Cook, stirring every 4 minutes.'), 'Stir every 4 min');
  assert.equal(at('Laisser mijoter 10 minutes en remuant de temps en temps.', 10), 'Stir every 5 min');
  for (const t of ['Cook 4 minutes per side.', 'Cook without stirring for 10 minutes.', 'Stir in the cream and simmer.', 'Whisk, stirring constantly.', 'Do not stir.', 'Return to the oven.', 'Stir the sauce, then bake.']) assert.equal(at(t), '', t);
});

test('mood game: every dish has a feel, and the four answers are understood', () => {
  for (const r of catalog.recipes) assert.ok(hasFeel(r.id), r.id);
  for (const [q, v] of [['yes', 1], ['a little', 0.5], ['not really', -1], ["don't mind", 0], ['no', -1], ['oui', 1], ['maybe', 0.5]] as const) assert.equal(moodAnswer(q), v, q);
  for (const q of ['no milk', 'yes but what about the rice in this dish', 'what can i cook']) assert.equal(moodAnswer(q), undefined, q);
});

const isMeat = (r: Recipe) => r.lines.some((l) => l.role !== 'optional' && l.id !== 'stock' && engine.ingredient(l.id).traits.some((t) => ['meat', 'fish', 'shellfish'].includes(t)));
/** Plays honestly for one dish, and says which guess was right. */
function play(target: string, seed: number, p = prefs): { tries: number; questions: number; seen: string[] } {
  const feels = feelsOf(engine.recipe(target)!, isMeat(engine.recipe(target)!));
  let r = ask('Guess what I’m in the mood for', undefined, p, everything, seed);
  let questions = 0; const seen: string[] = [];
  for (let i = 0; i < 20; i++) {
    const m = r.about.mood!;
    if (r.dishes) { seen.push(...r.dishes.map((d) => d.id)); if (r.dishes.some((d) => d.id === target)) return { tries: seen.indexOf(target) + 1, questions, seen }; if (!m.guess) return { tries: 99, questions, seen }; r = ask('Not that one', r.about, p); continue; }
    questions++; assert.deepEqual(r.ask, MOOD_ASK);
    r = ask(feels.has(m.ask!) ? 'Yes' : 'Not really', r.about, p);
  }
  throw new Error('never ends');
}

test('mood game: ends within 7 questions, and usually finds the dish someone has in mind', () => {
  let first = 0, found = 0, all = 0;
  for (const r of catalog.recipes) for (const seed of [1, 2, 3]) { const g = play(r.id, seed); all++; assert.ok(g.questions <= 7 && g.questions >= 3, `${r.id} ${g.questions}`); if (g.tries === 1) first++; if (g.tries < 99) found++; }
  console.log(`first guess ${Math.round(100 * first / all)}%, within the game ${Math.round(100 * found / all)}%`);
  assert.ok(first / all > 0.35, `first ${first / all}`); assert.ok(found / all > 0.75, `found ${found / all}`);
});

test('mood game: never guesses something this person can’t eat, also when an allergy was only mentioned in the chat', () => {
  const p: Preferences = { ...prefs, diets: ['vegetarian'], avoidGroups: ['nuts'] };
  for (const r of catalog.recipes) for (const id of play(r.id, 5, p).seen) { const d = engine.resolve(engine.recipe(id)!, everything, p); assert.equal(d.blocked, false); for (const l of d.lines) for (const a of l.amounts) assert.ok(engine.allowed(a.id, p), `${id}: ${a.id}`); }
  let r = ask('I am allergic to eggs, what can I cook?');
  r = ask('guess my mood', r.about);
  for (let i = 0; i < 12; i++) { for (const d of r.dishes ?? []) for (const l of engine.resolve(engine.recipe(d.id)!, everything, { ...prefs, avoidGroups: ['egg'] }).lines) assert.ok(l.amounts.length || l.line.role === 'optional' , d.id); assert.ok(r.about.without?.allergic, 'the allergy is kept'); r = ask(r.dishes ? 'Not that one' : 'Yes', r.about); if (!r.about.mood) break; }
});

test('mood game: different openings, a clear end, and other questions still work', () => {
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => ask('guess my mood', undefined, prefs, everything, s).text)).size > 2);
  let r = ask('guess my mood');
  assert.match(ask('how long do red lentils take', r.about).text, /lentil/i);
  while (!r.dishes) r = ask('Yes', r.about);
  const id = r.dishes[0]!.id;
  const yes = ask('Yes, that’s it', r.about);
  assert.deepEqual(yes.act, { kind: 'cook', label: 'Open the recipe', recipeId: id });
  assert.match(ask('Start again', r.about).text, /I’ll guess/);
  assert.match(ask('something spicy with chicken').text, /dish/); assert.equal(ask('I am in the mood for pasta').about.mood, undefined);
  assert.ok(ask('je ne sais pas, devine mon humeur').about.mood); assert.ok(ask('I don’t know what to eat').about.mood);
  assert.ok(ask('guess my mood', undefined, prefs, []).about.mood, 'works with an empty kitchen');
});
