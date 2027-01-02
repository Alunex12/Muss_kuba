import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog as catalog, createEngine, defaultPreferences as prefs, durationIn, fromArabic, meanwhile, timerAsk } from '../src/index.ts';

test('reads how long, in numbers and words, in three languages', () => {
  for (const [q, n] of [
    ['10 minutes', 10], ['10min', 10], ['ten minutes', 10], ['twenty-five minutes', 25], ['1 hour', 1 * 60], ['an hour', 60], ['1h30', 90], ['1 hour 30', 90], ['1 hour and 15 minutes', 75], ['half an hour', 30], ['an hour and a half', 90], ['a quarter of an hour', 15], ['90 seconds', 1.5], ['2 and a half minutes', 2.5], ['2.5 minutes', 2.5], ['2,5 minutes', 2.5], ['a minute', 1],
    ['quinze minutes', 15], ['une demi-heure', 30], ['une heure et demie', 90], ['un quart d’heure', 15], ['trente-cinq minutes', 35], ['une heure', 60], ['deux heures', 120],
    ['10 دقائق', 10], ['١٠ دقائق', 10], ['عشر دقائق', 10], ['خمس دقائق', 5], ['دقيقتين', 2], ['نصف ساعة', 30], ['ربع ساعة', 15], ['ساعة', 60], ['ساعة ونصف', 90], ['ساعتين', 120], ['خمس وعشرين دقيقة', 25], ['عشرين دقيقة', 20], ['٣٠ ثانية', 0.5],
  ] as const) assert.equal(durationIn(q), n, q);
  for (const q of ['10', 'ten eggs', 'step 3', '200 ml', 'for 4 people', '', 'كم بقي']) assert.equal(durationIn(q), null, q);
});

test('understands the usual ways to ask for a timer', () => {
  for (const [q, minutes] of [['set a timer for 10 minutes', 10], ['Set a 10 minute timer', 10], ['timer 10 min', 10], ['start the timer', null], ['can you set another timer for 5 minutes', 5], ['add a 10 minute timer', 10], ['remind me in 10 minutes', 10], ['set an alarm for half an hour', 30],
    ['mets un minuteur de 10 minutes', 10], ['lance le minuteur', null], ['ajoute un minuteur de 5 minutes', 5], ['minuteur dix minutes', 10], ['اضبط مؤقت 10 دقائق', 10], ['شغل المؤقت', null], ['مؤقت لمدة ربع ساعة', 15], ['ذكرني بعد 10 دقائق', 10]] as const) {
    const a = timerAsk(q); assert.equal(a?.do, 'set', q); assert.equal(a!.minutes, minutes, q);
  }
  for (const q of ['how long is left?', 'how much time is left', 'how much longer', 'time left', 'how many minutes left on the timer', 'combien de temps reste-t-il ?', 'il reste combien de temps', 'temps restant', 'كم بقي؟', 'كم باقي من الوقت', 'الوقت المتبقي']) assert.equal(timerAsk(q)?.do, 'left', q);
  for (const q of ['stop the timer', 'cancel timer', 'turn off the alarm', 'stop', 'arrête le minuteur', 'annule le minuteur', 'أوقف المؤقت', 'ألغ المؤقت']) assert.equal(timerAsk(q)?.do, 'stop', q);
  for (const [q, n] of [['5 more minutes', 5], ['add 5 minutes', 5], ['another 2 minutes please', 2], ['add five minutes to the timer', 5], ['encore 5 minutes', 5], ['ajoute 5 minutes', 5], ['5 دقائق أخرى', 5], ['زد 5 دقائق', 5]] as const) { const a = timerAsk(q); assert.equal(a?.do, 'add', q); assert.equal(a!.minutes, n, q); }
});

test('knows which timer is meant', () => {
  assert.deepEqual(timerAsk('Stop the step 3 timer'), { do: 'stop', minutes: null, step: 2, named: true });
  assert.deepEqual(timerAsk('Mets un minuteur de 5 minutes pour l’étape 4'), { do: 'set', minutes: 5, step: 3, named: true });
  assert.deepEqual(timerAsk('أوقف جميع المؤقتات'), { do: 'stop', minutes: null, all: true, named: true });
  assert.deepEqual(timerAsk('Stop the 10 minute timer'), { do: 'stop', minutes: 10, named: true });
  assert.deepEqual(timerAsk('Stop all timers'), { do: 'stop', minutes: null, all: true, named: true });
  assert.deepEqual(timerAsk('Add 5 minutes to step 3'), { do: 'add', minutes: 5, step: 2, named: false });
  assert.deepEqual(timerAsk('Add 5 minutes to the 10 minute timer'), { do: 'add', minutes: 5, of: 10, named: true });
});

test('leaves everything else alone', () => {
  for (const q of ['Something under 20 minutes', 'something more in 20 minutes', 'how do timers work', 'how do I set a timer for 10 minutes', 'how long do eggs take', 'what can I do with leftovers', 'more ideas under 30 minutes', 'stop using butter', 'add eggs', 'is there a timer', 'cook for 10 minutes', 'I have no cream', 'what is left in my kitchen', 'dinner in 30 minutes', 'ماذا أطبخ', '', 'remind me how to cook rice']) assert.equal(timerAsk(q), null, q);
});

const engine = createEngine(catalog);
const all = catalog.ingredients.map((i) => i.id);
const steps = (id: string) => engine.steps(engine.resolve(engine.recipe(id)!, all, prefs, { servings: 2 }), prefs.steak);
const ready = (id: string, at: number) => { const m = meanwhile(steps(id), at); return m && [m.step, m.start, m.uses.map((u) => u.id)]; };

test('says what the next steps need that isn’t in the pan yet', () => {
  // Salt alone is nothing to prepare, so it looks one step further.
  assert.deepEqual(ready('lentil-soup', 3), [5, false, ['lemon', 'bread']]);
  assert.deepEqual(ready('butter-chicken', 4), [5, false, ['cream']]);
  assert.deepEqual(ready('koshari', 1), [2, true, ['onion']], 'a step that starts with “Meanwhile” can start');
  assert.equal(ready('lentil-soup', 5), null, 'nothing after the last step');
});
test('suggests nothing while a step needs someone at the stove', () => {
  const list = steps('lentil-soup').map((s, i) => (i === 3 ? { ...s, text: 'Simmer, stirring constantly.' } : s));
  assert.equal(meanwhile(list, 3), null);
});
test('only ever names foods of a later step', () => {
  for (const r of catalog.recipes) { const list = steps(r.id); list.forEach((_, i) => { const m = meanwhile(list, i); if (!m) return; assert.ok(m.step > i && (m.uses.length || m.start), r.id); for (const u of m.uses) assert.ok(list[m.step]!.uses.includes(u)); }); }
});

test('turns a whole Arabic question into one the helper knows', () => {
  for (const [q, en] of [['ما عندي كريمة', 'I have no cream'], ['ليس لدي حليب', 'I have no milk'], ['لا يوجد بيض وزبدة', 'I have no eggs and butter'], ['ما بديل الزبدة؟', 'What can I use instead of butter?'], ['ماذا أستخدم بدل البيض؟', 'What can I use instead of eggs?'], ['بماذا أستبدل الكريمة', 'What can I use instead of cream?'],
    ['ماذا أحضر الآن؟', 'What can I do meanwhile?'], ['ماذا أفعل في هذه الأثناء', 'What can I do meanwhile?'], ['الخطوة التالية', 'Next step'], ['ماذا أطبخ؟', 'What can I cook?'], ['ماذا أطبخ بدون بيض', 'What can I cook without eggs?'], ['عندي حساسية من المكسرات', 'I am allergic to nuts'], ['عندي بيض وأرز', 'I have eggs and rice'], ['ماذا ينقصني؟', 'What am I missing?'], ['شكرا', 'Thanks'],
    ['ماذا أطبخ بالدجاج', 'What can I cook with chicken?']] as const) assert.equal(fromArabic(q, catalog.ingredients), en, q);
});
test('every allergy has its Arabic name', () => {
  for (const [q, en] of [['المكسرات', 'nuts'], ['السمك', 'fish'], ['الألبان', 'dairy'], ['منتجات الألبان', 'dairy'], ['الغلوتين', 'gluten'], ['السمسم', 'sesame'], ['القشريات', 'shellfish'], ['الصويا', 'soy'], ['البيض', 'eggs'], ['الحليب', 'milk']]) {
    assert.equal(fromArabic(`عندي حساسية من ${q}`, catalog.ingredients), `I am allergic to ${en}`, q);
    assert.equal(fromArabic(`لدي حساسية لل${q!.replace(/^ال/, '')}`, catalog.ingredients)?.startsWith('I '), true, q);
  }
});
test('an Arabic question it only half understands gets nothing', () => {
  for (const q of ['ماذا أطبخ بدون شيء غريب', 'ما عندي وقت', 'عندي بيض وشيء غريب', 'ما الطقس اليوم', 'ماذا أطبخ لصديقي بدون بيض']) assert.equal(fromArabic(q, catalog.ingredients), null, q);
  assert.equal(fromArabic('عندي حساسية من شيء غريب', catalog.ingredients), 'I have an allergy', 'an allergy is never passed over');
});
