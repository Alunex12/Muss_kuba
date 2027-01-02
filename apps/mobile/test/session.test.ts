import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog, createEngine, defaultPreferences as prefs } from '@musskuba/core';
import { migrate } from '../src/data/migrate.ts';
import { answered, clock, dropTimer, finished, justFinished, pinned, running, tidySession, timerId, withoutTimer, withTimer, type Session } from '../src/data/session.ts';

const engine = createEngine(bundledCatalog);
const T = 1_767_000_000_000;
const base: Session = { recipeId: 'chicken-rice', servings: 3, overrides: {}, step: 2, ticked: [0, 2], timers: [], savedAt: T };

test('the time left comes from the end time, however long the app was away', () => {
  const s = withTimer(base, 1, 8, T);
  const left = (now: number) => clock(s.timers[0]!.end - now);
  assert.equal(left(T), '8:00');
  assert.equal(left(T + 5 * 60_000 + 500), '3:00');
  assert.equal(left(T + 60 * 60_000), '0:00');
  assert.equal(running(s, T + 7 * 60_000).length, 1);
  assert.equal(finished(s, T + 8 * 60_000).length, 1);
  assert.equal(clock(90 * 60_000), '1:30:00');
});

test('one timer per step, several at once, each with its own alarm', () => {
  let s = withTimer(withTimer(base, 1, 8, T), 3, 14, T);
  assert.equal(s.timers.length, 2);
  const first = timerId(s.timers[0]!);
  s = withTimer(s, 1, 8, T + 1000);
  assert.equal(s.timers.length, 2);
  assert.ok(!s.timers.map(timerId).includes(first));
  assert.deepEqual(withoutTimer(s, 1).timers.map((t) => t.step), [3]);
});

test('only a timer that ended just now rings in the app', () => {
  const [t] = withTimer(base, 1, 1, T).timers;
  assert.deepEqual([T + 59_999, T + 60_000, T + 64_000, T + 300_000].map((n) => justFinished(t!, n)), [false, true, true, false]);
});

test('a saved session comes back whole after the app is closed', () => {
  const s = withTimer(base, 1, 8, T);
  assert.deepEqual(tidySession(JSON.parse(JSON.stringify(s)), T + 60_000), s);
  // Through the real save format, from this version and from the one before it.
  const now = { ...s, savedAt: Date.now(), timers: [] };
  for (const v of [2, 3]) assert.deepEqual(migrate({ pantry: ['egg'], cooking: now }, v).cooking, now);
  assert.equal(migrate({ pantry: ['egg'] }, 2).cooking, null);
});

test('damaged and forgotten sessions are dropped, without touching the rest', () => {
  for (const x of [null, 5, 'x', {}, { ...base, step: -1 }, { ...base, recipeId: 4 }]) assert.equal(tidySession(x, T), null);
  assert.equal(tidySession(base, T + 25 * 60 * 60_000), null);
  assert.deepEqual(tidySession({ ...base, timers: [null, { step: 1 }, 'x'], ticked: 'x', overrides: null }, T), { ...base, ticked: [] });
  assert.deepEqual(migrate({ pantry: ['egg'], cooking: 7 }, 3).pantry, ['egg']);
});

test('changing the kitchen halfway doesn’t change the dish', () => {
  const r = engine.recipe('garlic-shrimp')!;
  const before = engine.resolve(r, ['chicken', 'garlic', 'rice', 'stock', 'lemon'], prefs);
  const overrides = pinned(before);
  const texts = (pantry: string[]) => engine.steps(engine.resolve(r, pantry, prefs, { overrides })).map((s) => s.text);
  assert.ok(before.swaps.length > 0);
  assert.deepEqual(texts(['chicken', 'garlic', 'rice', 'stock', 'lemon', 'shrimp', 'butter', 'bread']), engine.steps(before).map((s) => s.text));
});

test('chili oil joined the sesame, soy and nuts groups, so people who avoid it are asked once', () => {
  const p = { prefs: { ...prefs, avoid: ['chili_oil'] } };
  assert.deepEqual(migrate(p, 2).askGroups, ['chili_oil']);
  assert.deepEqual(migrate(p, 3).askGroups, []);
});

test('turn and stir reminders come at the right moments, survive a restart, and never crowd the end', async () => {
  const { cueDue, cueNext, cueTimes, withTimer: add } = await import('../src/data/session.ts');
  const base = { recipeId: 'x', servings: 2, overrides: {}, step: 0, ticked: [], timers: [], savedAt: 1_000_000 };
  const min = 60_000;
  const t0 = 1_000_000;
  const stir = add(base, 0, 7, t0, { do: 'stir', every: 2 }).timers[0]!;
  assert.deepEqual(cueTimes(stir).map((x) => (x - t0) / min), [2, 4, 6]);
  assert.deepEqual(cueTimes(add(base, 0, 4, t0, { do: 'stir', every: 2 }).timers[0]!).map((x) => (x - t0) / min), [2], 'none when the timer rings');
  assert.deepEqual(cueTimes(add(base, 0, 10, t0, { do: 'turn', every: 5, once: true }).timers[0]!).map((x) => (x - t0) / min), [5]);
  assert.deepEqual(cueTimes(add(base, 0, 10, t0).timers[0]!), []);
  assert.equal(cueDue(stir, t0 + 2 * min + 5000), t0 + 2 * min); assert.equal(cueDue(stir, t0 + 2 * min + 16_000), undefined); assert.equal(cueNext(stir, t0 + 3 * min), t0 + 4 * min);
  const s = migrate({ pantry: ['egg'], cooking: { ...base, savedAt: Date.now(), timers: [{ ...stir, end: Date.now() + min }, { ...stir, step: 1, end: Date.now() + min, cue: { do: 'explode', every: -1 } }] } }, 4).cooking!;
  assert.deepEqual(s.timers.map((t) => t.cue), [{ do: 'stir', every: 2 }, undefined]);
});

test('the steak choice and the reminder switch are kept, and damaged ones are dropped', () => {
  const p = (x: object) => migrate({ pantry: ['egg'], prefs: x }, 4).prefs;
  assert.equal(p({ steak: 'rare' }).steak, 'rare'); assert.equal(p({ steak: 'raw' }).steak, undefined); assert.equal(p({}).steak, undefined);
  assert.equal(p({ reminders: false }).reminders, false); assert.equal(p({ reminders: 'no' }).reminders, undefined);
});

test('the countdown on the lock screen says the step, when to turn or stir, and when it is ready', async () => {
  const { countdownText, countdownTitle, timeOf } = await import('../src/data/session.ts');
  const at = (h: number, m: number) => new Date(2026, 11, 29, h, m).getTime();
  assert.equal(timeOf(at(9, 5)), '09:05'); assert.equal(timeOf(at(0, 0)), '00:00');
  const t = { step: 2, minutes: 8, end: at(19, 42) };
  assert.equal(countdownTitle(t, 'Steak with garlic butter'), 'Step 3: Steak with garlic butter');
  assert.equal(countdownText(t), 'Ready at 19:42.');
  assert.equal(countdownText({ ...t, cue: { do: 'turn', every: 4, once: true } }), 'Turn over at 19:38. Ready at 19:42.');
  assert.equal(countdownText({ ...t, cue: { do: 'stir', every: 2 } }), 'Stir every 2 min. Ready at 19:42.');
  assert.equal(countdownText({ ...t, minutes: 2, cue: { do: 'stir', every: 2 } }), 'Ready at 19:42.', 'no reminder will come, so none is promised');
});

test('what the helper was asked for happens to the right timer', async () => {
  const { countdownTitle, timerName } = await import('../src/data/session.ts');
  let s = answered(withTimer(base, 1, 8, T, { do: 'stir', every: 2 }), { set: 5, step: 1, own: true }, T);
  assert.deepEqual(s.timers.map((t) => [t.step, t.minutes, !!t.own]), [[1, 8, false], [1, 5, true]], 'the step keeps its own timer');
  s = answered(s, { set: 5, step: 1, own: true }, T); assert.equal(new Set(s.timers.map(timerId)).size, 3, 'two alike still ring apart');
  assert.deepEqual(withTimer(s, 1, 8, T + 1).timers.filter((t) => t.own).length, 2, 'starting the step’s timer leaves the others alone');
  assert.deepEqual(withoutTimer(s, 1).timers.every((t) => t.own), true);
  const [step, own] = s.timers as [typeof s.timers[0], typeof s.timers[0]];
  const longer = answered(s, { add: 5, to: step! }, T + 60_000).timers[0]!;
  assert.deepEqual([longer.end - step!.end, longer.minutes, longer.cue], [300_000, 13, { do: 'stir', every: 2 }], 'the reminders keep their rhythm');
  const again = answered(s, { add: 5, to: step! }, step!.end + 10_000).timers[0]!;
  assert.deepEqual([again.end, again.minutes, again.cue], [step!.end + 310_000, 5, undefined], 'one that rang starts from now');
  assert.deepEqual(answered(s, { stop: [own!] }, T).timers.length, 2); assert.deepEqual(dropTimer(s, own!).timers.length, 2);
  assert.deepEqual(answered(s, { stop: [{ step: 9, end: 1 }] }, T).timers, s.timers, 'one that is gone already changes nothing');
  assert.deepEqual([timerName(step!), timerName(own!)], ['Step 2', 'Timer, 5 minutes']); assert.equal(countdownTitle(own!, 'Lentil soup'), 'Timer, 5 minutes: Lentil soup');
  // Saved and opened again, also by a version that wrote nonsense.
  assert.equal(tidySession(JSON.parse(JSON.stringify(s)), T)!.timers.filter((t) => t.own).length, 2);
  assert.equal(tidySession({ ...s, timers: [{ ...own!, own: 'yes' }] }, T)!.timers[0]!.own, undefined);
});
test('a swap from the helper only changes the dish it was offered for', async () => {
  const { swappedIn } = await import('../src/data/session.ts');
  const choice = { label: 'Use yogurt', recipeId: base.recipeId, line: 'cream', sub: 'x' };
  assert.deepEqual(swappedIn({ ...base, overrides: { egg: 'original' } }, choice)!.overrides, { egg: 'original', cream: 'x' });
  assert.equal(swappedIn({ ...base, recipeId: 'other' }, choice), null); assert.equal(swappedIn(null, choice), null);
});
