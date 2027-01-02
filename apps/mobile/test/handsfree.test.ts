import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandsFree, type HandsFreeState, type Phone } from '../src/data/handsfree.ts';

/** A phone that does nothing by itself: the test decides when speech ends, when words are heard and when time passes. */
function fake() {
  const log: string[] = [];
  const p = { talking: null as null | (() => void), heard: null as null | ((c: 'next' | 'repeat' | 'back') => void), ended: null as null | ((e?: string) => void), timers: [] as { run: () => void; on: boolean }[] };
  const phone: Phone = {
    say: (t, done) => { log.push(`say ${t}`); p.talking = done; }, hush: () => { p.talking = null; },
    hear: (h, e) => { log.push('hear'); p.heard = h; p.ended = e; }, deaf: () => { log.push('deaf'); },
    later: (run) => { const t = { run, on: true }; p.timers.push(t); return () => { t.on = false; }; },
  };
  const tick = () => { const due = p.timers.filter((t) => t.on); p.timers = []; due.forEach((t) => t.run()); };
  return { p, phone, log, tick };
}
const make = () => {
  const f = fake(); const acts: string[] = []; let state!: HandsFreeState;
  const h = createHandsFree(f.phone, (s) => { state = s; }, (c) => { acts.push(typeof c === 'string' ? c : c.ask); if (c === 'repeat') h.repeat(); });
  return { ...f, acts, h, state: () => state };
};
const finishTalking = (p: ReturnType<typeof fake>['p']) => { const d = p.talking; p.talking = null; d?.(); };

test('reads first, then listens, and a word turns the page', () => {
  const { p, h, log, acts, state } = make();
  h.turnOn('one'); assert.deepEqual(log, ['say one']); h.listen(true); assert.equal(state().hearing, false, 'not while it speaks');
  finishTalking(p); assert.equal(state().hearing, true);
  p.heard!('next'); h.show('two'); assert.deepEqual(acts, ['next']); assert.equal(state().hearing, false); assert.deepEqual(log.slice(-2), ['deaf', 'say two']);
  finishTalking(p); assert.equal(state().hearing, false, 'waits until the microphone is really off'); p.ended!('aborted'); assert.equal(state().hearing, true);
});
test('the microphone stays off until someone asks for it, and off after cooking', () => {
  const { p, h, log, state } = make();
  h.turnOn('one'); finishTalking(p); h.show('two'); finishTalking(p); assert.ok(!log.includes('hear'));
  h.listen(true); assert.equal(state().hearing, true); h.turnOff(); assert.deepEqual([state().on, state().listen, state().hearing], [false, false, false]);
  p.ended!(); h.show('three'); assert.equal(state().hearing, false); h.turnOn('four'); finishTalking(p); assert.equal(state().listen, false, 'a new start is silent about the microphone');
});
test('an alarm silences it, and afterwards it goes on where it was', () => {
  const { p, h, log, state } = make();
  h.turnOn('one'); h.listen(true); h.quiet(true); assert.equal(p.talking, null); h.show('two'); assert.equal(log.at(-1), 'say one');
  h.quiet(false); assert.equal(log.at(-1), 'say two'); finishTalking(p); assert.equal(state().hearing, true);
  h.quiet(true); assert.equal(state().hearing, false); p.ended!('aborted'); assert.equal(state().hearing, false); h.quiet(false); assert.equal(state().hearing, true, 'nothing was missed, so nothing is read again'); assert.equal(log.filter((x) => x === 'say two').length, 1);
});
test('silence starts it again, a refusal stops it, and a broken service doesn’t loop forever', () => {
  const a = make(); a.h.turnOn('one'); finishTalking(a.p); a.h.listen(true);
  for (let i = 0; i < 30; i++) { a.p.ended!('no-speech'); a.tick(); assert.equal(a.state().hearing, true); }
  a.p.ended!('not-allowed'); assert.deepEqual([a.state().listen, a.state().problem], [false, 'microphone']);
  const b = make(); b.h.turnOn('one'); finishTalking(b.p); b.h.listen(true);
  for (let i = 0; i < 5; i++) { b.p.ended!('client'); b.tick(); }
  assert.deepEqual([b.state().listen, b.state().problem], [false, 'failed']);
});
test('in any order of events it never listens while it speaks, while an alarm rings, or when it is off', () => {
  let seed = 7; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  for (let run = 0; run < 400; run++) {
    const { p, h, tick, state } = make(); let quiet = false; let n = 0;
    for (let i = 0; i < 60; i++) {
      [() => h.turnOn(`s${n}`), () => h.turnOff(), () => h.show(`s${++n}`), () => h.repeat(), () => h.listen(true), () => h.listen(false), () => { quiet = !quiet; h.quiet(quiet); }, () => finishTalking(p), () => p.heard?.(rnd(2) ? 'next' : 'repeat'), () => { const e = p.ended; p.ended = null; e?.(['no-speech', 'aborted', 'client', undefined][rnd(4)]); }, tick][rnd(11)]!();
      const s = state(); if (!s) continue;
      if (s.hearing) assert.ok(s.on && s.listen && !s.reading && !p.talking && !quiet, JSON.stringify(s));
      if (p.talking) assert.ok(s.on && !quiet);
    }
  }
});
