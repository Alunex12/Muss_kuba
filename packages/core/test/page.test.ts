import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog, createEngine, draftLines, readPage, repairText, scanRecipes, layout, tidyLine, type TextLine } from '../src/index.ts';

/** Four posters that were read wrongly on a phone, with the text and the mistakes it returned. */
const lines = (rows: (string | number)[][]) => (rows as [string, number, number, number, number][]).map(([text, x, y, w, h]): TextLine => ({ text, x, y, w, h }));
const engine = createEngine(bundledCatalog);
const read = (rows: (string | number)[][]) => {
  const { text, unsure } = repairText(layout(lines(rows)).join('\n'));
  return { unsure, all: scanRecipes(text, bundledCatalog.ingredients).map((s) => ({ title: s.draft.title, ing: s.draft.ingredients.split('\n'), steps: s.draft.steps.split('\n'), lines: draftLines(s.draft, engine) })) };
};
const corn = [["Creamy Mexican Street Corn Cup", 53, 56, 1206, 106], ["INGREDIENTS:", 60, 234, 395, 43], ["Corn kernels – 4 cups", 37, 312, 470, 54], ["• Butter -3 tbsp", 33, 377, 333, 54], ["Mayonnaise- 3 tbsp", 37, 451, 452, 50], ["Mexican crema /sour cream-2 cup", 37, 521, 746, 52], ["Lime juice", 43, 590, 232, 59], ["Chilli powder", 37, 665, 294, 52], ["Salt", 29, 737, 122, 49], ["• Fresh", 28, 803, 155, 52], ["cilantro", 43, 868, 163, 50]];
const pico = [["Pico de Gallo", 156, 79, 1490, 238], ["INGREDIENTS + FINAL RESULT", 428, 328, 964, 42], ["TOMATOES", 293, 871, 202, 47], ["RED ONION", 792, 871, 205, 47], ["CILANTRO", 1288, 871, 185, 47], ["JALAPEÑO", 318, 1307, 198, 58], ["GARLIC", 835, 1313, 144, 52], ["LIME JUICE", 1252, 1315, 215, 48]];
const gum = [["HOMEMADE", 201, 33, 412, 53], ["BUBBLE", 53, 93, 777, 168], ["GUM", 759, 94, 542, 165], ["INGREDIENTS", 78, 308, 266, 37], [". 80 g gum base", 68, 359, 271, 40], [". 90 g powdered sugar", 68, 407, 370, 41], ["。120 ml light corn syrup", 72, 456, 395, 42], ["5 tsp vegetable glycerin", 73, 506, 410, 40], [". 1 tsp bubble gum flavoring oil", 72, 556, 506, 39], [". 5 drops pink gel food coloring (optional)", 71, 606, 656, 42], ["1. MELT THE GUM BASE", 52, 731, 352, 30], ["2. ADD LIQUID INGREDIENTS", 635, 732, 421, 33], ["3. ADD FLAVOR & COLOR", 1200, 733, 369, 30], ["Stir the light corn syrup and", 625, 1135, 393, 36], ["Place the gum base in a heatproof", 41, 1137, 474, 33], ["Mix in the bubble gum flavoring", 1202, 1132, 456, 39], ["vegetable glycerin into the", 625, 1179, 386, 35], ["bowl and melt it over a double", 42, 1181, 423, 30], ["oil. If using, add the pink gel food", 1202, 1178, 483, 37], ["boiler, stirring occasionally until", 39, 1219, 447, 38], ["melted gum base until fully", 627, 1225, 389, 33], ["coloring and stir until the color is", 1204, 1225, 476, 33], ["smooth. Alternatively, microwave in", 39, 1264, 497, 34], ["combined and smooth.", 627, 1269, 320, 30], ["evenly distributed.", 1204, 1269, 261, 33], ["20-30 second intervals, stirring", 41, 1304, 439, 39], ["between each interval.", 40, 1348, 314, 35], ["4. INCORPORATE POWDERED SUGAR", 46, 1415, 530, 34], ["5. KNEAD THE GUM", 632, 1416, 286, 33], ["6. ROLL AND CUT", 1200, 1414, 257, 36], ["Place the powdered sugar in a", 39, 1769, 430, 35], ["Dust a clean work surface with", 623, 1771, 435, 29], ["Roll the gum into a sheet about", 1202, 1770, 453, 33], ["mixing bowl. Pour the warm gum", 36, 1811, 471, 36], ["powdered sugar. Knead the gum", 621, 1812, 462, 34], ["½ cm ( inch) thick. Cut into bite-", 1202, 1813, 498, 29], ["mixture over it and gradually mix", 35, 1852, 467, 35], ["dough for 5-10 minutes until it", 623, 1853, 444, 33], ["sized squares, strips, or any", 1200, 1853, 401, 36], ["with a spatula until a thick dough", 37, 1893, 466, 35], ["becomes smooth, elastic, and no", 623, 1895, 463, 30], ["desired shape.", 1202, 1896, 214, 37], ["forms.", 34, 1931, 96, 39], ["longer sticky. Add a little more", 621, 1935, 438, 33], ["powdered sugar if needed.", 621, 1972, 382, 39], ["8. STORE", 624, 2059, 141, 37], ["7. LET IT SET", 43, 2061, 192, 34], ["TIPS", 1212, 2055, 149, 49], [".Do not overheat the gum base,", 1207, 2118, 456, 35], ["as it can become too stiff.", 1236, 2158, 360, 32], ["Wear food-safe gloves when", 1218, 2203, 414, 35], ["kneading if the mixture is", 1238, 2244, 353, 30], ["still warm.", 1236, 2280, 148, 33], ["Experiment with different food-", 1216, 2328, 463, 33], ["safe flavoring oils for unique", 1237, 2364, 394, 38], ["gum flavors.", 1237, 2401, 181, 40], ["Allow the pieces to rest at", 38, 2438, 392, 36], ["Store the homemade bubble", 623, 2442, 404, 30], ["Dust finished pieces lightly", 1210, 2445, 407, 42], ["room temperature for 2-4", 37, 2482, 389, 35], ["gum in an airtight container at", 620, 2482, 444, 39], ["with powdered sugar to", 1236, 2488, 344, 35], ["hours until firm.", 37, 2525, 232, 33], ["room temperature for up to", 619, 2526, 398, 33], ["prevent sticking.", 1239, 2528, 230, 34], ["2 weeks.", 620, 2566, 129, 31]];
const fruit = [["5 FRUIT", 157, 48, 737, 183], ["SALADS", 875, 61, 735, 156], ["To", 669, 224, 211, 167], ["EASY • FRESH • MAKE AHEAD", 544, 417, 680, 36], ["BERRY BLAST SALAD", 155, 516, 474, 52], ["DRESSING", 51, 620, 141, 27], ["SALAD", 377, 617, 98, 31], ["5 cup vanilla yogurt", 50, 663, 266, 36], ["• 1 cup strawberries, sliced", 379, 663, 324, 30], ["• 1 tbsp honey", 51, 707, 177, 39], [".1 cup blueberries", 379, 703, 230, 33], ["• 1 tsp lemon juice", 52, 755, 226, 35], [".1 cup raspberries", 378, 746, 229, 35], ["• 1 cup blackberries", 378, 789, 241, 35], ["h cup granola", 376, 831, 196, 36], ["2 TROPICAL PARADISE SALAD", 156, 950, 591, 49], ["DRESSING", 49, 1051, 143, 30], ["SALAD", 376, 1051, 98, 31], ["M cup coconut yogurt", 51, 1094, 274, 34], ["• 1 cup pineapple chunks", 379, 1096, 290, 29], [".1tbsp lime juice", 51, 1137, 212, 33], ["• 1 cup mango chunks", 378, 1136, 259, 32], [".1 tsp honey", 49, 1179, 163, 37], ["• 1 cup kiwi, sliced", 380, 1180, 218, 30], ["½ cup shredded coconut", 378, 1220, 310, 32], ["cup toasted almonds", 378, 1261, 291, 33], ["CITRUS SUNSHINE SALAD", 153, 1377, 573, 49], ["DRESSING", 51, 1479, 140, 27], ["SALAD", 375, 1477, 99, 30], ["M cup orange juice", 49, 1520, 241, 33], ["• 1 cup orange segments", 379, 1522, 288, 30], ["• 1 tbsp honey", 50, 1561, 175, 37], [".1cup mandarin segments", 379, 1563, 318, 32], ["• 1 tsp lime juice", 53, 1608, 195, 30], ["• 1 cup red grapes, halved", 380, 1607, 301, 30], [".Pinch of mint", 51, 1650, 180, 30], ["h cup pomegranate", 377, 1648, 253, 34], [".2tbsp fresh mint", 378, 1687, 221, 36], ["4 APPLE CINNAMON SALAD", 153, 1804, 551, 49], ["DRESSING", 49, 1899, 143, 29], ["SALAD", 373, 1897, 101, 33], ["h cup vanilla yogurt", 49, 1940, 259, 35], ["• 2 cups apples, diced", 379, 1941, 257, 30], ["• 1 tbsp maple syrup", 51, 1984, 241, 35], ["½ cup celery, chopped", 376, 1978, 286, 35], ["M cup raisins", 377, 2015, 179, 37], ["½ tsp cinnamon", 50, 2029, 210, 32], ["cup walnuts", 377, 2056, 193, 33], ["• 1 tbsp lemon juice", 378, 2094, 236, 37], ["5 RAINB0W FRUIT SALAD", 155, 2203, 537, 49], ["DRESSING", 50, 2292, 140, 26], ["SALAD", 376, 2291, 98, 30], ["M cup lime juice", 51, 2334, 212, 30], ["• 1 cup watermelon", 380, 2334, 229, 27], ["• 1 tbsp honey", 51, 2370, 173, 35], [".1 cup cantaloupe", 378, 2369, 223, 35], [".1 tsp chia seeds", 52, 2412, 208, 32], ["• 1 cup honeydew", 379, 2408, 213, 32], ["(optional)", 88, 2450, 120, 34], ["• 1 cup red grapes", 378, 2446, 216, 31], ["• 1 cup blueberries", 380, 2483, 223, 29], ["PERFECT FOR LUNCH, PARTIES & ON-THE-GO!", 434, 2551, 914, 33]];

test('"Food – amount" is the same as "amount food"', () => {
  const { all: [one, ...rest], unsure } = read(corn);
  assert.equal(rest.length, 0);
  assert.deepEqual(one!.ing, ['4 cups Corn kernels', '3 tbsp Butter', '3 tbsp Mayonnaise', '½ cup sour cream', 'Lime juice', 'Chilli powder', 'Salt', 'cilantro']);
  assert.deepEqual(unsure, ['½ cup Mexican crema /sour cream']);
  // The form shows it the way it stands in the list by then.
  assert.equal(tidyLine(unsure[0]!, bundledCatalog.ingredients), '½ cup sour cream');
});

test('labels under photos are ingredients of their own', () => {
  const { all: [one] } = read(pico);
  assert.deepEqual(one!.ing, ['Tomatoes', 'Red onion', 'Cilantro', 'Jalapeño', 'Garlic', 'Lime juice']);
  assert.deepEqual(one!.steps, ['Mix everything together.']);
});

test('panels side by side are read one at a time, and tips stay out of the ingredients', () => {
  const { all: [one, ...rest] } = read(gum);
  assert.equal(rest.length, 0);
  assert.equal(one!.title, 'Homemade bubble gum');
  assert.equal(one!.ing.length, 6);
  assert.equal(one!.steps.length, 9);
  assert.equal(one!.steps[0], '1. Place the gum base in a heatproof bowl and melt it over a double boiler, stirring occasionally until smooth. Alternatively, microwave in 20-30 second intervals, stirring between each interval.');
  assert.match(one!.steps[4]!, /^5\. Dust a clean work surface/);
  assert.match(one!.steps[8]!, /^Tips: Do not overheat the gum base/);
});

test('five numbered salads with two lists each become five recipes', () => {
  const { all, unsure } = read(fruit);
  assert.deepEqual(all.map((r) => r.title), ['Berry blast salad', 'Tropical paradise salad', 'Citrus sunshine salad', 'Apple cinnamon salad', 'Rainbow fruit salad']);
  // The two lists of each salad are its parts.
  assert.deepEqual(all.map((r) => r.ing.filter((l) => !l.endsWith(':')).length), [8, 8, 9, 8, 8]);
  assert.ok(all.every((r) => r.ing.filter((l) => l.endsWith(':')).length === 2));
  assert.deepEqual(all[0]!.ing.filter((l) => !l.endsWith(':')).slice(0, 4), ['½ cup vanilla yogurt', '1 tbsp honey', '1 tsp lemon juice', '1 cup strawberries, sliced']);
  assert.ok(all[2]!.ing.includes('1 Pinch of mint'));
  // Every fraction that was too small to read is shown for checking.
  assert.equal(unsure.length, 10);
  assert.ok(all.every((r) => r.ing.every((i) => !/^[a-z] cup|salad(?!:$)/i.test(i))));
});

test('columns, tables and numbered captions keep their order', () => {
  const at = (text: string, x: number, y: number, h = 24): TextLine => ({ text, x, y, w: text.length * h * 0.5, h });
  assert.deepEqual(readPage([at('METHOD', 520, 100), at('Ingredients', 40, 100), at('• 200 g rice', 40, 150), at('• 1 lemon', 40, 190), at('Boil the rice until', 520, 150), at('just tender.', 520, 186), at('Add the lemon.', 520, 240)]),
    ['Ingredients', '• 200 g rice', '• 1 lemon', 'METHOD', 'Boil the rice until', 'just tender.', 'Add the lemon.']);
  assert.deepEqual(readPage([at('200 g', 0, 0), at('flour', 200, 2), at('4', 0, 40), at('eggs', 200, 41), at('Butter', 0, 80), at('3 tbsp', 200, 81)]), ['200 g flour', '4 eggs', 'Butter – 3 tbsp']);
  assert.deepEqual(readPage([at('1. Heat the oven', 0, 0), at('2. Cut the potatoes', 0, 58), at('3. Rub with oil', 0, 116)]), ['1. Heat the oven', '2. Cut the potatoes', '3. Rub with oil']);
  assert.deepEqual(readPage([at('2. MIX', 300, 0), at('1. MELT', 0, 0), at('Melt the butter in a', 0, 200), at('small pan.', 0, 230), at('Mix in the sugar and', 300, 200), at('stir until smooth.', 300, 230)]), ['1. Melt the butter in a small pan.', '2. Mix in the sugar and stir until smooth.']);
});
