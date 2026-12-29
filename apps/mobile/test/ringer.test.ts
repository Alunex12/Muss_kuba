import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createRinger } from '../src/data/ringer.ts';
import { onSaveChange, reportSave } from '../src/data/saving.ts';

/** Behaves like expo-audio on Android: it plays until it is paused. */
const device = () => {
  const made: { playing: boolean; loop: boolean }[] = [];
  const make = () => { const p = { playing: false, loop: false, play() { p.playing = true; }, pause() { p.playing = false; }, seekTo: async () => {} }; made.push(p); return p; };
  return { made, make };
};

test('stopping the timer sound really stops it, every time', () => {
  const { made, make } = device();
  const ringer = createRinger(make);
  ringer.stop();
  for (let i = 0; i < 3; i += 1) {
    ringer.start(); ringer.start();
    assert.deepEqual(made.map((p) => p.playing), [true]);
    ringer.stop();
    assert.ok(made.every((p) => !p.playing && !p.loop));
  }
  assert.equal(made.length, 1);
});

test('a failed save is reported once, and cleared by the next one that works', () => {
  const heard: boolean[] = [];
  const stop = onSaveChange((f) => heard.push(f));
  reportSave(true); reportSave(false); reportSave(false); reportSave(true);
  stop();
  reportSave(false); reportSave(true);
  assert.deepEqual(heard, [false, true, false]);
});

test('no message shown to people carries a technical code', () => {
  const src = join(import.meta.dirname, '../src');
  for (const f of readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x))) for (const [line] of readFileSync(join(src, f), 'utf8').matchAll(/(?:new ReadError|setError|setProblem)\(.*$/gm)) assert.doesNotMatch(line.replace(/e instanceof ReadError \? e\.message/, ''), /e\.message|String\(e|reason\(/, f);
});
