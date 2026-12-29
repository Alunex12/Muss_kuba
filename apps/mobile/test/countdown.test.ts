import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const at = (f: string) => join(import.meta.dirname, '..', f);
const read = (f: string) => readFileSync(at(f), 'utf8');
const kotlin = read('modules/cooking-timer/android/src/main/java/expo/modules/cookingtimer/CookingTimerModule.kt');

test('the lock screen module is found by Expo and speaks the same language as the app', () => {
  const config = JSON.parse(read('modules/cooking-timer/expo-module.config.json'));
  const [name] = config.android.modules;
  assert.ok(existsSync(at(`modules/cooking-timer/android/src/main/java/${name.replaceAll('.', '/')}.kt`)));
  assert.ok(kotlin.includes(`package ${name.slice(0, name.lastIndexOf('.'))}\n`));
  const app = read('src/data/countdown.ts') + read('src/data/countdowns.ts');
  assert.equal(/Name\("(\w+)"\)/.exec(kotlin)![1], /requireOptionalNativeModule<Native>\('(\w+)'\)/.exec(app)![1]);
  const native = /interface Native \{([\s\S]*?)\n\}/.exec(app)![1]!;
  for (const [, f] of kotlin.matchAll(/Function\("(\w+)"\)/g)) assert.match(native, new RegExp(`\\b${f}\\(`));
  assert.match(kotlin, /Function\("show"\) \{ id: String, title: String, text: String, end: Double, step: Int ->/);
});

test('its code reaches Expo: no ignore rule leaves out the android folder of a module', () => {
  for (const f of ['.gitignore', '../../.gitignore']) for (const rule of read(f).split(/\r?\n/)) assert.doesNotMatch(rule.trim(), /^\*{0,2}\/?(?:android|modules)\/?$(?<!^\/android)/, `${f}: ${rule}`);
});

test('the alarm doesn’t depend on it, and doesn’t clear it', () => {
  const alarm = read('src/data/alarm.ts');
  assert.match(alarm, /setCountdowns\(timers, dish\);\n  inTurn/);
  assert.match(alarm, /!n\.request\.identifier\.startsWith\(NOT_OURS\)/);
  assert.match(read('../../node_modules/expo-notifications/android/src/main/java/expo/modules/notifications/service/delegates/ExpoPresentationDelegate.kt'), /INTERNAL_IDENTIFIER_SCHEME = "expo-notifications"/);
});

test('countdowns follow the timers: start, cancel, swipe away, restart, and notifications allowed later', async () => {
  const { createCountdowns } = await import('../src/data/countdowns.ts');
  const on = new Map<string, string>(); const log: string[] = []; let allowed = false;
  const native = { show: (id: string, title: string) => { log.push(`show ${title}`); if (allowed) on.set(id, title); return allowed; }, hide: (id: string) => { log.push('hide'); on.delete(id); }, shown: () => [...on.keys()] };
  const set = createCountdowns(native);
  const a = { step: 0, minutes: 5, end: 300_000 }; const b = { step: 2, minutes: 8, end: 480_000 };
  set([a], 'Soup', 0); assert.equal(on.size, 0);
  allowed = true; set([a], 'Soup', 1000); assert.deepEqual([...on.values()], ['Step 1: Soup'], 'shown once it is allowed');
  set([a, b], 'Soup', 2000); assert.equal(on.size, 2);
  log.length = 0; set([a, b], 'Soup', 3000); assert.deepEqual(log, [], 'nothing is posted twice');
  on.delete('timer-0-300000'); set([a, b], 'Soup', 4000); assert.equal(on.size, 1, 'one that was swiped away stays away');
  set([a, b], 'Soup', 300_000); assert.equal(on.size, 1); set([a], 'Soup', 310_000); assert.equal(on.size, 0, 'cancelled or finished');
  on.set('timer-9-1', 'left over'); createCountdowns(native)([b], 'Soup', 5000); assert.deepEqual([...on.values()], ['Step 3: Soup'], 'one from before the app was closed is cleared');
});
