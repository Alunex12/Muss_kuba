import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bundledCatalog, cueNow, cueText, doneness, foodNames, steakWarning } from '@musskuba/core';
import { dishes, phrases } from '../src/i18n/phrases.ts';
import { helperVoice } from '../src/i18n/helper.ts';
import { languageOf, translator } from '../src/i18n/tr.ts';

const missed: string[] = [];
const fr = translator('fr', (t) => missed.push(t));
const ar = translator('ar', (t) => missed.push(t));
/** Without the marks that only steer the direction. */
const plain = (t: string) => t.replace(/[\u2066\u2069]/g, '');

/** Halves of longer sentences, which are tested as a whole below, and what is said aloud in English. */
const PARTS = new Set(['photo', 'English', 'This one needs', 'These need', 'Write the amounts in front if you know them, or delete', 'What am I missing?', 'Stir', 'Turn over', 'That was the last step. Enjoy your meal.', 'This is the first step.', 'It’s', 'They’re', 'More', 'Fewer']);

test('every fixed sentence on the screens is in the list, in both languages', () => {
  const src = new URL('../src/', import.meta.url);
  const known = new Set(phrases.map(([en]) => en));
  assert.equal(known.size, phrases.length, 'a sentence is in the list twice');
  for (const [en, a, b] of phrases) { assert.ok(a && b, en); assert.match(b, /\p{Script=Arabic}/u, en); }
  const lost: string[] = [];
  for (const dir of ['screens', 'ui']) for (const file of readdirSync(new URL(`${dir}/`, src))) {
    if (!file.endsWith('.tsx')) continue;
    const code = readFileSync(new URL(`${dir}/${file}`, src), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const found = [
      ...[...code.matchAll(/\b(?:label|title|text|hint|yes|no)="([^"]+)"/g)].map((m) => m[1]!),
      ...[...code.matchAll(/<Text(?: [^<>]*(?:=>[^<>]*)?)?>([^<>{}]+)<\/Text>/g)].map((m) => m[1]!.trim()),
      ...[...code.matchAll(/\btr\('((?:[^'\\]|\\.)+)'\)/g)].map((m) => m[1]!),
      ...[...code.matchAll(/\? '([A-Z][^'\n]+)' : '([A-Z][^'\n]+)'/g)].flatMap((m) => [m[1]!, m[2]!]),
      // Whole sentences, wherever they stand.
      ...[...code.matchAll(/'([A-Z“][^'\n]* [^'\n]*[.?])'/g)].map((m) => m[1]!),
      ...[...code.matchAll(/set(?:Error|Note)\('([^']+)'\)/g)].map((m) => m[1]!),
    ];
    for (const t of found) if (/\p{L}{2}/u.test(t) && !known.has(t) && !PARTS.has(t) && !(file === 'Chat.tsx' && helperVoice('ar')(t) !== `\u2066${t}\u2069`)) lost.push(`${file}: ${t}`);
  }
  for (const m of readFileSync(new URL('data/reader.ts', src), 'utf8').matchAll(/(?:ReadError\(|[?:] )'([A-Z][^']+\.)'/g)) if (!known.has(m[1]!) && !/^(?:If the pin|Add screenshots or)/.test(m[1]!)) lost.push(`reader.ts: ${m[1]}`);
  assert.deepEqual(lost, []);
});

test('every food and every dish has its name in French and Arabic', () => {
  for (const i of bundledCatalog.ingredients) for (const l of ['fr', 'ar'] as const) assert.ok(foodNames[l][i.id]?.name, `${l} ${i.id}`);
  for (const l of ['fr', 'ar'] as const) for (const id of Object.keys(foodNames[l])) assert.ok(bundledCatalog.ingredients.some((i) => i.id === id), id);
  for (const r of bundledCatalog.recipes) { assert.equal(fr(r.title), dishes[r.id]![0]); assert.equal(plain(ar(r.title)), dishes[r.id]![1]); }
  assert.equal(Object.keys(dishes).length, bundledCatalog.recipes.length);
});

test('amounts follow the grammar of each language', () => {
  const both = (t: string) => [fr(t), plain(ar(t))];
  assert.deepEqual(both('2 tbsp oil'), ['2 c. à s. d’huile d’olive', '2 ملعقة كبيرة زيت زيتون']);
  assert.deepEqual(both('3 cloves garlic'), ['3 gousses d’ail', '3 فصوص ثوم']);
  assert.deepEqual(both('200 g rice'), ['200 g de riz', '200 غ أرز']);
  assert.deepEqual(both('1 1/2 carrots'), ['1 1/2 carotte', '1 1/2 حبة جزر']);
  assert.equal(fr('60 ml yogurt'), '60 ml de yaourt nature');
  assert.deepEqual(both('Timer, 5 minutes: time’s up'), ['Minuteur, 5 minutes : c’est l’heure', 'مؤقت 5 دقائق: انتهى الوقت']);
  assert.deepEqual(both('Timer, 5 minutes: 4:24'), ['Minuteur, 5 minutes : 4:24', 'مؤقت 5 دقائق: 4:24']);
  assert.doesNotMatch(ar('Banana oat pancakes, 15 minutes. bananas instead of eggs. Needs bananas and oats.'), /[a-z]/);
  assert.doesNotMatch(ar('Carbonara, 20 minutes. Needs turkey bacon, eggs and parmesan.. Uses 1 thing you have, 1 swap'), /[a-z]/);
  assert.deepEqual(both('4 eggs'), ['4 œufs', '4 بيضات']);
  assert.deepEqual(both('1 can tuna'), ['1 boîte de thon', '1 علبة تونة']);
  assert.deepEqual(both('salt, to taste'), ['sel, selon le goût', 'ملح، حسب الذوق']);
  assert.deepEqual(both('60 ml oat cream (new)'), ['60 ml d’oat cream (nouveau)', '60 مل oat cream (جديد)']);
  // Someone's own words are never touched.
  assert.equal(fr('Teta’s lentil bake'), 'Teta’s lentil bake');
  // In an Arabic line, "1 1/2" would otherwise turn into "1/2 1".
  assert.equal(ar('1 1/2 carrots').startsWith('\u20661 1/2\u2069'), true);
});

test('sentences with something in them are translated as a whole', () => {
  missed.length = 0;
  assert.deepEqual([fr('Plus 480 ml water'), plain(ar('Plus 480 ml water')), fr('480 ml water'), fr('3 to buy'), fr('Toppings'), plain(ar('Sauce'))], ['Et 480 ml d’eau', 'و480 مل ماء', '480 ml d’eau', '3 à acheter', 'Garnitures', 'الصلصة']);
  for (const t of ['Protein 12 g, carbs 40 g, fat 8 g', 'In 100 g: 41 kcal', 'January 2027', '20 recipes on this page', 'Get 1 recipe', 'Get 12 recipes', 'Opened 3 of 20 recipes', 'Couldn’t read “Soup” and “Pie”.', 'The closest thing in the app is Mozzarella. Dishes can swap one for the other.', 'Like Feta', 'Use Feta', '25 minutes', '1 minute', 'Italian', 'Dinner', 'Add Onion', 'Remove 2 onions']) { assert.notEqual(plain(ar(t)), t); }
  assert.deepEqual([fr('Video on YouTube, 4:05'), fr('Video on a.fr'), fr('Video, 0:50')], ['Vidéo sur YouTube, 4:05', 'Vidéo sur a.fr', 'Vidéo, 0:50']);
  assert.deepEqual([plain(ar('Video on YouTube, 4:05')), plain(ar('Video, 0:50'))], ['فيديو على YouTube، 4:05', 'فيديو، 0:50']);
  assert.equal(fr('Yogurt instead of cream. Needs rice and eggs.'), 'Yaourt nature au lieu de crème. Il manque : riz et œufs.');
  assert.equal(plain(ar('Yogurt instead of cream, plus 2 more swaps')), 'زبادي بدل كريمة، وبديلان غيره');
  assert.equal(plain(ar('Shakshuka, 30 minutes. Cheddar instead of feta, plus 1 more swap')), 'شكشوكة، 30 دقيقة. جبن شيدر بدل جبن فيتا، وبديل واحد غيره');
  assert.equal(plain(ar('3 dishes')), '3 أطباق');
  assert.equal(plain(ar('12 dishes')), '12 طبقًا');
  assert.equal(fr('30 minutes, Middle Eastern, dinner'), '30 minutes, Moyen-Orient, dîner');
  assert.equal(fr('Merged: “2 onions” and “1 onion” into 3 onions.'), 'Réunis : “2 onions” et “1 onion”, soit 3 oignons.');
  for (const t of ['This needs a one-time download of about 60 MB. Without Wi-Fi it uses mobile data. After that, translating works offline.']) { assert.match(fr(t), /60 Mo/); assert.match(ar(t), /60 ميغابايت/); }
  for (const t of ['Step 2 of 6', 'Step 2: stir now', 'Step 2: time’s up', 'Next: Fry the onion.', 'Start 10 min timer', 'Uses 5 things you have, 1 swap', 'Helps finish your mushrooms and yogurt, uses 2 more things', 'Contains peanut butter and soy sauce, which you don’t eat.', 'All fish', 'Leave out all fish and shellfish',
    'Eggs (past your date), Milk and 2 more', 'Mushrooms, Plain yogurt', 'About 470 calories a serving', '31 December', '3 days left, 31 December', 'Onion, use today'.replace('use', 'Use'), 'I have onions', 'Swap onions', 'Very close, in your kitchen', 'Resume cooking, step 3', 'Save 2 recipes', 'Reading the video, 40%', '• 3 onions', '• 200 g and 1 can tomatoes', 'Put 3 ticked items in my kitchen',
    ...doneness.flatMap((d) => [`${d.side} minutes a side, off the heat at ${d.off} °C: ${d.look}.`, steakWarning(d)]).filter(Boolean),
    ...[{ do: 'stir', every: 2 }, { do: 'stir', every: 1 }, { do: 'turn', every: 4, once: true }, { do: 'turn', every: 1.5 }].flatMap((c) => [cueText(c as never), cueNow(c as never)])]) {
    assert.notEqual(fr(t), t); assert.doesNotMatch(plain(ar(t)).replace(/“[^”]*”|Fry the onion\.|kcal/g, ''), /[A-Za-z]{2}/, t);
  }
  assert.deepEqual(missed, []);
});

test('the phone’s language is used until someone chooses', () => {
  assert.deepEqual([languageOf('system', 'fr-FR'), languageOf('system', 'ar-EG'), languageOf('system', 'de-DE'), languageOf('en', 'ar')], ['fr', 'ar', 'en', 'en']);
});
