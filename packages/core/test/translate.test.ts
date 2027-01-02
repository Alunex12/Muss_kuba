import assert from 'node:assert/strict';
import { test } from 'node:test';
import { languageOfText, translateText, type Lang } from '../src/index.ts';

const plain = (t: string) => t.replace(/[\u2066\u2069]/g, '');
/** A translator that changes only the words in its list, and keeps what it was given. */
const fake = (words: Record<string, string>) => {
  const heard: string[] = [];
  const say = async (t: string) => { heard.push(t); return Object.entries(words).reduce((out, [a, b]) => out.replaceAll(a, b), t); };
  return { heard, say };
};

test('tells English, French and Arabic apart, and doesn’t guess at other languages', () => {
  const is = (t: string, l: Lang | null) => assert.equal(languageOfText(t), l, t);
  is('Chop the onion. Simmer for 20 minutes.', 'en');
  is('Chop onion. Fry until golden.', 'en');
  is('Émincer les oignons et les faire revenir dans le beurre.', 'fr');
  is('Mélangez la farine avec le sucre', 'fr');
  is('يقطع البصل ويقلى في الزيت', 'ar');
  is('أضف 200 غ من cream cheese واخلطه', 'ar');
  is('Picar la cebolla y freír en aceite con el ajo.', null);
  is('Die Zwiebel hacken und in Butter braten.', null);
  is('Tritare la cipolla e soffriggere con il burro.', null);
  is('', null); is('200 g', null);
});

test('the translator never sees an amount, unit or temperature, and the app writes them back', async () => {
  const { heard, say } = fake({ Add: 'Ajouter', ' of flour': ' de farine', 'and heat to': 'et chauffer à', for: 'pendant' });
  const out = await translateText('Add 1 1/2 tbsp flour and heat to 350°F for 10-12 minutes.', 'en', 'fr', say);
  assert.equal(out, 'Ajouter 1 1/2 c. à soupe de farine et chauffer à 350 °F pendant 10-12 minutes.');
  assert.doesNotMatch(heard[0]!, /tbsp|350|1\/2|10-12|°/);
  assert.match(heard[0]!, /^Add \d{3} of flour and heat to \d{3} for \d{3} minutes\.$/);
});

test('units are understood and written in all three languages, without converting', async () => {
  const same = async (t: string) => t;
  const to = async (t: string, from: Lang, l: Lang) => plain(await translateText(t, from, l, same));
  assert.equal(await to('2 cups, 8-ounce, 1 lb, 250ml, 3 teaspoons, 180 degrees C, 1 tablespoon', 'en', 'ar'), '2 كوب, 8 أونصات, 1 رطل, 250 مل, 3 ملاعق صغيرة, 180 °م, 1 ملعقة كبيرة');
  assert.equal(await to('2 c. à s., 1 cuillère à café, 3 tasses, 50 cl, 200 grammes, 180 °C', 'fr', 'en'), '2 tbsp, 1 tsp, 3 cups, 50 cl, 200 g, 180°C');
  assert.equal(await to('٢٥٠ غرام، 3 ملاعق كبيرة، 2 كوب، 180 درجة مئوية', 'ar', 'fr'), '250 g، 3 c. à soupe، 2 tasses، 180 °C');
  // A capital C is a cup in "2 C flour" and a temperature in "180 C".
  assert.equal(await to('2 C, 180C, 1 1/2 C, 350 F, 2 F', 'en', 'fr'), '2 tasses, 180 °C, 1 1/2 tasse, 350 °F, 2 F');
  assert.equal(await to('½ cup and 1½ cups', 'en', 'fr'), '1/2 tasse and 1 1/2 tasse');
  assert.equal(await to('Cut 5 strips, 2 large ones, 4 tspoons', 'en', 'fr'), 'Cut 5 strips, 2 large ones, 4 tspoons');
});

test('an amount that goes missing, doubles or changes leaves the whole step as it was', async () => {
  const step = 'Add 2 tbsp oil. Fry it well.';
  const lose = async (t: string) => t.replace(/\d+/, '').replace('Fry', 'Frire');
  const twice = async (t: string) => t.replace(/(\d+)/, '$1 $1');
  const other = async (t: string) => t.replace(/\d+/, '20');
  for (const say of [lose, twice, other, async () => '', async () => '  ']) assert.equal(await translateText(step, 'en', 'fr', say), step);
});

test('a sentence without measures gets a second chance as it is written', async () => {
  const say = async (t: string) => (/\b2\b/.test(t) ? 'Casser 2 œufs.' : 'Casser des œufs.');
  assert.equal(await translateText('Crack 2 eggs.', 'en', 'fr', say), 'Casser 2 œufs.');
  const words = async (t: string) => (/\b2\b/.test(t) ? 'Casser deux œufs.' : 'Casser des œufs.');
  assert.equal(await translateText('Crack 2 eggs.', 'en', 'fr', words), 'Crack 2 eggs.');
});

test('Arabic digits coming back are understood, and "1 1/2" keeps its order', async () => {
  const say = async (t: string) => t.replace('Add', 'أضف').replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
  assert.equal(await translateText('Add 1 1/2 cups.', 'en', 'ar', say), 'أضف \u20661 1/2\u2069 كوب.');
});

test('a known food that stayed untranslated gets the app’s name, and nothing else does', async () => {
  const same = async (t: string) => t;
  assert.equal(await translateText('Hacher cilantro.', 'en', 'fr', same), 'Hacher coriandre.');
  assert.equal(await translateText('Cilantro', 'en', 'fr', same), 'Coriandre');
  // "Oil" can be any oil, and "beef" any beef: the app's own name would say more than the recipe does.
  for (const s of ['Sunflower oil', 'Diced beef']) assert.equal(await translateText(s, 'en', 'fr', same), s);
  assert.deepEqual([await translateText('Hacher onion.', 'en', 'fr', same), await translateText('Hacher onions.', 'en', 'fr', same)], ['Hacher oignon.', 'Hacher oignons.']);
  assert.equal(await translateText('Add raisins.', 'en', 'fr', async () => 'Ajouter les raisins secs.'), 'Ajouter les raisins secs.');
  assert.equal(await translateText('Serve.', 'en', 'fr', async () => 'Servir avec cilantro.'), 'Servir avec cilantro.');
});

test('a failing translator is an error, not a translation', async () => {
  await assert.rejects(translateText('Serve.', 'en', 'fr', async () => { throw new Error('no model'); }));
  assert.equal(await translateText('Serve.', 'en', 'en', async () => 'x'), 'Serve.');
  assert.equal(await translateText('200 g', 'en', 'ar', async () => 'x'), '200 غ', 'nothing to translate, so nobody is asked');
});
