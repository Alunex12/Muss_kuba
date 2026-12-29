import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', f), 'utf8'));

/**
 * Expo SDK 58 shrinks release builds with R8, which removes the constructors that ML Kit's start-up classes are created through.
 * Every photo then fails with "getClass() on a null object reference", in the APK only.
 */
test('the Android release build keeps the text reader working', () => {
  const { expo } = JSON.parse(readFileSync(join(import.meta.dirname, '../app.json'), 'utf8'));
  const [, props] = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-build-properties');
  assert.equal(props.android.enableMinifyInReleaseBuilds, false);
  assert.match(props.android.extraProguardRules, /ComponentRegistrar \{ <init>\(\); \}/);
});

test('timers can ring on time and no microphone is asked for', () => {
  const { expo } = read('app.json');
  assert.ok(expo.android.permissions.includes('android.permission.SCHEDULE_EXACT_ALARM'));
  const options = (name: string) => expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === name)[1];
  assert.deepEqual(options('expo-notifications').sounds, ['./assets/timer.wav', './assets/nudge.wav']);
  assert.deepEqual([options('expo-audio').recordAudioAndroid, options('expo-audio').enableBackgroundPlayback, options('expo-audio').microphonePermission], [false, false, false]);
});

test('the version people see is the same everywhere', () => {
  assert.equal(read('app.json').expo.version, read('package.json').version);
});

test('release builds: no drawing over other apps, one processor type for testers, all of them for Google Play', () => {
  const { expo } = read('app.json');
  const { build } = read('eas.json');
  assert.ok(expo.android.blockedPermissions.includes('android.permission.SYSTEM_ALERT_WINDOW'));
  assert.ok(expo.plugins.includes('./plugins/processors'));
  assert.deepEqual([build.preview.android.buildType, build.preview.env.MUSSKUBA_PROCESSORS], ['apk', 'arm64-v8a']);
  assert.deepEqual([build.production.android.buildType, build.production.env], ['app-bundle', undefined]);
  // The same name and a rising build number are what let an update install over the old app and keep its data.
  assert.equal(expo.android.package, 'com.musskuba.app');
  assert.ok(build.preview.autoIncrement && build.production.autoIncrement);
});
