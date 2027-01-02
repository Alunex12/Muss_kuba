import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrate, tidy, VERSION } from '../src/data/migrate.ts';
import { createTranslators, type Native } from '../src/data/translators.ts';
import { forget, merged, wanted, type Translations } from '../src/data/translations.ts';

const at = (f: string) => join(import.meta.dirname, '..', f);
const read = (f: string) => readFileSync(at(f), 'utf8');

test('the translator module is found by Expo and speaks the same language as the app', () => {
  const [name] = JSON.parse(read('modules/recipe-translator/expo-module.config.json')).android.modules;
  const file = `modules/recipe-translator/android/src/main/java/${name.replaceAll('.', '/')}.kt`;
  assert.ok(existsSync(at(file)));
  const kotlin = read(file);
  assert.ok(kotlin.includes(`package ${name.slice(0, name.lastIndexOf('.'))}\n`));
  const app = read('src/data/translate.ts') + read('src/data/translators.ts');
  assert.equal(/Name\("(\w+)"\)/.exec(kotlin)![1], /requireOptionalNativeModule<Native>\('(\w+)'\)/.exec(app)![1]);
  const native = /interface Native \{([\s\S]*?)\n\}/.exec(app)![1]!;
  const offered = [...kotlin.matchAll(/Function\("(\w+)"\)/g)].map((m) => m[1]!);
  assert.deepEqual(offered.sort(), ['download', 'downloaded', 'translate']);
  for (const f of offered) assert.match(native, new RegExp(`\\b${f}\\(`));
  assert.match(read('modules/recipe-translator/android/build.gradle'), /com\.google\.mlkit:translate:17\.0\.3/);
});

const phone = (has: string[], more: Partial<Native> = {}): Native & { log: string[] } => {
  const log: string[] = [];
  return {
    log, downloaded: async () => has,
    download: async (from, to) => { log.push(`download ${from} ${to}`); has.push(from, to); },
    translate: async (t, from, to) => { log.push(`${from}>${to} ${t}`); return `(${t})`; }, ...more,
  };
};

test('says which languages are still to be downloaded, and English never counts', async () => {
  const p = phone(['fr']);
  const t = createTranslators(p);
  assert.deepEqual(await t.missing('en', 'fr'), []);
  assert.deepEqual(await t.missing('fr', 'ar'), ['ar']);
  assert.deepEqual(await createTranslators(phone([])).missing('fr', 'ar'), ['fr', 'ar']);
  await t.download('fr', 'ar'); assert.deepEqual(await t.missing('fr', 'ar'), []);
});

test('a download that never ends is given up', async () => {
  const t = createTranslators(phone([], { download: () => new Promise(() => {}) }), 20);
  await assert.rejects(t.download('en', 'fr'));
});

test('translates each text from its own language, keeps what is done when it is stopped, and passes errors on', async () => {
  const p = phone(['fr', 'ar']);
  const texts = [{ text: 'Servir.', from: 'fr' as const }, { text: 'Cut it.', from: 'en' as const }, { text: 'Add 2 tbsp.', from: 'en' as const }];
  const done: Record<string, string> = {};
  await createTranslators(p).all(texts, 'ar', (a, b) => { done[a] = b; }, () => false);
  assert.deepEqual(p.log.slice(0, 2), ['fr>ar Servir.', 'en>ar Cut it.']);
  assert.deepEqual(Object.keys(done), ['Servir.', 'Cut it.', 'Add 2 tbsp.']);
  const some: string[] = [];
  await createTranslators(p).all(texts, 'ar', (a) => { some.push(a); }, () => some.length === 1);
  assert.deepEqual(some, ['Servir.']);
  await assert.rejects(createTranslators(phone([], { translate: async () => { throw new Error('no model'); } })).all(texts, 'ar', () => {}, () => false));
});

test('two screens add to one translation, and a changed step asks again', () => {
  let t: Translations = { a: { to: 'fr', on: true, texts: {} } };
  t = merged(t, 'a', 'fr', { 'Cut.': 'Couper.' });
  t = merged(t, 'a', 'fr', { 'Fry.': 'Frire.' });
  t = merged(t, 'a', 'ar', { 'Fry.': 'اقلِ.' });
  assert.deepEqual(t.a!.texts, { fr: { 'Cut.': 'Couper.', 'Fry.': 'Frire.' }, ar: { 'Fry.': 'اقلِ.' } });
  assert.deepEqual(wanted([{ text: 'Cut.', from: 'en' }, { text: 'Cut it all.', from: 'en' }, { text: 'Servir.', from: 'fr' }, { text: '', from: 'en' }], t.a!.texts.fr, 'fr'), [{ text: 'Cut it all.', from: 'en' }]);
  assert.equal(merged(t, 'gone', 'fr', { a: 'b' }), t, 'a deleted recipe stays deleted');
  const many = merged(t, 'a', 'fr', Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`s${i}`, 'x'])));
  assert.equal(Object.keys(many.a!.texts.fr!).length, 300);
  assert.ok('s899' in many.a!.texts.fr!);
  assert.deepEqual(forget(t, 'a'), {});
});

test('saved translations survive loading, and damaged ones never take the rest with them', () => {
  const good = { a: { to: 'fr', on: true, texts: { fr: { 'Cut.': 'Couper.' } } } };
  assert.deepEqual(tidy({ translations: good }).translations, good);
  assert.deepEqual(tidy({ translations: { ...good, b: 5, c: { to: 'de', on: true, texts: {} }, d: { to: 'ar', on: 'x', texts: { ar: { a: 5, b: 'ب' }, de: {} } } } }).translations, { ...good, d: { to: 'ar', on: false, texts: { ar: { b: 'ب' } } } });
  for (const bad of [undefined, null, 'x', [1]]) assert.deepEqual(migrate({ pantry: ['egg'], translations: bad }, 6), { ...migrate({ pantry: ['egg'] }, 6), translations: {} });
  assert.equal(VERSION, 7);
});
