import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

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
