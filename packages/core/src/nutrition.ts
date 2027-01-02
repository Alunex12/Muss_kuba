import type { Engine } from './engine.ts';
import { density, inGrams, normalize, singular, weights, type Measure } from './names.ts';
import type { Ingredient, ResolvedRecipe, Unit } from './types.ts';

/**
 * Calories for 100 g, the way each food is weighed in the recipes: raw vegetables and meat, dry rice and pasta, drained cans.
 * From USDA FoodData Central (SR Legacy), rounded. Mixes that differ by brand (harissa, za'atar, chili oil, bagel seasoning) are typical values.
 */
export const kcal: Record<string, number> = {
  onion: 40, garlic: 149, tomato: 18, potato: 77, carrot: 41, bell_pepper: 26, mushroom: 22, spinach: 23, zucchini: 17, broccoli: 34, eggplant: 25, leek: 61, cucumber: 15, ginger: 80,
  lemon: 29, lime: 30, banana: 89, apple: 52, parsley: 36, cilantro: 23, basil: 23,
  chicken: 120, beef: 215, turkey_bacon: 226, salmon: 208, smoked_salmon: 117, tuna: 86, shrimp: 85, egg: 143, tofu: 144, chickpeas: 139, lentils: 358, beans: 91,
  milk: 61, butter: 717, cream: 340, yogurt: 61, cheddar: 403, parmesan: 392, feta: 265,
  rice: 365, pasta: 371, noodles: 350, bread: 265, tortillas: 218, flour: 364, oats: 389, canned_tomatoes: 32, tomato_paste: 82, coconut_milk: 197, stock: 5, soy_sauce: 53, peanut_butter: 588,
  vinegar: 21, honey: 304, sugar: 387, cornstarch: 381, baking_powder: 53, sesame_oil: 884, chili_oil: 750, bagel_seasoning: 400, oil: 884,
  salt: 0, pepper: 251, cumin: 375, paprika: 282, curry_powder: 325, cinnamon: 247, oregano: 265,
  cherry_tomatoes: 18, spring_onion: 32, chili: 40, cabbage: 25, lettuce: 17, cauliflower: 25, green_beans: 31, peas: 77, sweetcorn: 67, sweet_potato: 86, pumpkin: 35, okra: 33, celery: 14, beetroot: 44, avocado: 160, arugula: 25,
  orange: 47, strawberry: 32, mango: 60, dates: 277, mint: 44, dill: 43, thyme: 101, rosemary: 131,
  lamb: 282, steak: 201, white_fish: 82, white_beans: 114, fava_beans: 71, brown_lentils: 352,
  mozzarella: 299, ricotta: 150, cream_cheese: 350, halloumi: 320,
  couscous: 376, bulgur: 342, quinoa: 368, pita: 275, tahini: 595, harissa: 70, mustard: 60, mayonnaise: 680, olives: 116, almonds: 579, walnuts: 654, sesame_seeds: 573, chocolate: 579, cocoa: 228,
  vanilla_sugar: 387, brown_sugar: 380, raisins: 299, yeast: 325, baking_soda: 0,
  garlic_powder: 331, onion_powder: 341, cayenne: 318, bay_leaf: 313, vanilla: 288, icing_sugar: 389, breadcrumbs: 395, chicken_stock: 15, beef_stock: 8, pesto: 418, ketchup: 101, hot_sauce: 24, maple_syrup: 260, coconut_oil: 892,
  gnocchi: 155, pistachios: 560, coconut: 660, semolina: 360, sour_cream: 198, burrata: 285, shallot: 72, kale: 35, molokhia: 34, pomegranate: 83,
  turmeric: 312, ground_coriander: 298, garam_masala: 379, chili_flakes: 318, zaatar: 300, cardamom: 311,
};

/** Grams of protein, carbohydrates and fat. Carbohydrates include fiber, as on American labels. */
export interface Macros { protein: number; carbs: number; fat: number }
/** In 100 g, from the same source and weighed the same way: id, protein, carbohydrates, fat. */
const MACROS = `onion 1.1 9.3 0.1;garlic 6.4 33 0.5;tomato 0.9 3.9 0.2;potato 2 17 0.1;carrot 0.9 9.6 0.2;bell_pepper 1 6 0.3;mushroom 3.1 3.3 0.3;spinach 2.9 3.6 0.4;zucchini 1.2 3.1 0.3;broccoli 2.8 6.6 0.4;eggplant 1 5.9 0.2;leek 1.5 14 0.3;cucumber 0.7 3.6 0.1;ginger 1.8 18 0.8
lemon 1.1 9.3 0.3;lime 0.7 10.5 0.2;banana 1.1 23 0.3;apple 0.3 14 0.2;parsley 3 6.3 0.8;cilantro 2.1 3.7 0.5;basil 3.2 2.7 0.6
chicken 22.5 0 2.6;beef 18.6 0 15;turkey_bacon 16 4 17;salmon 20 0 13;smoked_salmon 18 0 4.3;tuna 19 0 1;shrimp 20 0.2 0.5;egg 12.6 0.7 9.5;tofu 17 2.8 8.7;chickpeas 7 22 2.6;lentils 24 63 2.2;beans 6 17 0.3
milk 3.2 4.8 3.3;butter 0.9 0.1 81;cream 2.8 2.7 36;yogurt 3.5 4.7 3.3;cheddar 23 3.1 33;parmesan 36 3.2 25;feta 14 3.9 21
rice 7.1 80 0.7;pasta 13 75 1.5;noodles 11 72 1.5;bread 9 49 3.2;tortillas 5.7 45 2.9;flour 10 76 1;oats 17 66 6.9;canned_tomatoes 1.6 7.3 0.3;tomato_paste 4.3 19 0.5;coconut_milk 2 2.8 21;stock 0.2 0.9 0.1;soy_sauce 8.1 4.9 0.6;peanut_butter 25 20 50
vinegar 0 0.9 0;honey 0.3 82 0;sugar 0 100 0;cornstarch 0.3 91 0.1;baking_powder 0 28 0;sesame_oil 0 0 100;chili_oil 2 8 80;bagel_seasoning 15 30 28;oil 0 0 100;salt 0 0 0;pepper 10 64 3.3;cumin 18 44 22;paprika 14 54 13;curry_powder 14 56 14;cinnamon 4 81 1.2;oregano 9 69 4.3
cherry_tomatoes 0.9 3.9 0.2;spring_onion 1.8 7.3 0.2;chili 1.9 8.8 0.4;cabbage 1.3 5.8 0.1;lettuce 1.2 3.3 0.3;cauliflower 1.9 5 0.3;green_beans 1.8 7 0.2;peas 5.2 14 0.4;sweetcorn 2.4 14 1.2;sweet_potato 1.6 20 0.1;pumpkin 1 8 0.1;okra 1.9 7.5 0.2;celery 0.7 3 0.2;beetroot 1.7 10 0.2;avocado 2 8.5 15;arugula 2.6 3.7 0.7
orange 0.9 12 0.1;strawberry 0.7 7.7 0.3;mango 0.8 15 0.4;dates 1.8 75 0.2;mint 3.3 8.4 0.7;dill 3.5 7 1.1;thyme 5.6 24 1.7;rosemary 3.3 21 5.9;lamb 17 0 23;steak 21 0 13;white_fish 18 0 0.7;white_beans 7.3 21 0.3;fava_beans 5.5 12 0.2;brown_lentils 25 63 1.1
mozzarella 22 2.4 22;ricotta 7.5 7.3 10;cream_cheese 6.2 5.5 34;halloumi 22 2 25;couscous 13 77 0.6;bulgur 12 76 1.3;quinoa 14 64 6.1;pita 9.1 56 1.2;tahini 17 21 54;harissa 2 9 3;mustard 3.7 5.8 3.3;mayonnaise 1 0.6 75;olives 0.8 6 11;almonds 21 22 50;walnuts 15 14 65;sesame_seeds 18 23 50;chocolate 6 52 38;cocoa 20 58 14;vanilla_sugar 0 100 0;brown_sugar 0.1 98 0;raisins 3.3 79 0.3;yeast 40 41 7.6;baking_soda 0 0 0
turmeric 9.7 67 3.3;ground_coriander 12 55 18;garam_masala 16 45 15;chili_flakes 12 50 17;zaatar 10 35 15;cardamom 11 68 6.7
garlic_powder 17 73 0.7;onion_powder 10 79 1;cayenne 12 57 17;bay_leaf 7.6 75 8.4;vanilla 0.1 13 0.1;icing_sugar 0 100 0;breadcrumbs 13 72 5.3;chicken_stock 1 0.9 0.5;beef_stock 1.5 0.3 0.1;pesto 5 7 42;ketchup 1 27 0.1;hot_sauce 0.9 4 0.6;maple_syrup 0 67 0.1;coconut_oil 0 0 99;gnocchi 4 33 0.5;pistachios 20 27 45;coconut 6.9 24 65;semolina 13 73 1;sour_cream 2.4 4.6 19;burrata 15 2 24;shallot 2.5 17 0.1;kale 2.9 4.4 1.5;molokhia 4.7 5.8 0.3;pomegranate 1.7 19 1.2`;
export const macros: Record<string, Macros> = Object.fromEntries(MACROS.split(/[;\n]/).map((l) => { const [id, protein, carbs, fat] = l.split(' '); return [id!, { protein: +protein!, carbs: +carbs!, fat: +fat! }]; }));

/** Common foods the app has no entry for. They turn up in recipes people add. [calories in 100 g, grams in 1 ml, grams in one] */
const OTHER: Record<string, [kcal: number, perMl?: number, each?: number]> = {
  'sour cream': [198, 0.97], 'garlic powder': [331, 0.62], 'onion powder': [341, 0.48], 'chili powder': [282, 0.54], 'fish sauce': [35, 1.2], 'maple syrup': [260, 1.33], 'vanilla extract': [288, 0.88],
  'rice vinegar': [18, 1], 'balsamic vinegar': [88, 1.07], 'coconut oil': [892, 0.92], 'icing sugar': [389, 0.5], kale: [35, 0.09], shallot: [72, 0.67, 30], pineapple: [50, 0.7], blueberry: [57, 0.62], raspberry: [52, 0.52], cashew: [553, 0.57], pistachio: [560, 0.52],
  hazelnut: [628, 0.57], pecan: [691, 0.42], peanut: [570, 0.62], barley: [352, 0.83], cod: [82], 'minced turkey': [148], water: [0, 1], 'ground ginger': [335, 0.36], nutmeg: [525, 0.47], 'black sesame seed': [573, 0.6],
  radish: [16, 0.49, 15], fennel: [31, 0.37, 230], asparagus: [20, 0.57, 16], grape: [69, 0.64, 5], peach: [39, 0.65, 150], pear: [57, 0.6, 178], kiwi: [61, 0.76, 75], watermelon: [30, 0.64], breadcrumb: [395, 0.45], ketchup: [101, 1.1], 'chia seed': [486, 0.68], 'pumpkin seed': [559, 0.5], 'sunflower seed': [584, 0.58],
};
const OTHER_MACROS: Record<string, Macros> = Object.fromEntries(`fish sauce 5 3.6 0;rice vinegar 0 0 0;balsamic vinegar 0.5 17 0;pineapple 0.5 13 0.1;blueberry 0.7 14 0.3;raspberry 1.2 12 0.7;cashew 18 30 44;hazelnut 15 17 61;pecan 9 14 72;peanut 26 16 49;barley 9.9 78 1.2;cod 18 0 0.7;minced turkey 20 0 8;water 0 0 0;ground ginger 9 72 4.2;nutmeg 5.8 49 36;black sesame seed 18 23 50;radish 0.7 3.4 0.1;fennel 1.2 7.3 0.2;asparagus 2.2 3.9 0.1;grape 0.7 18 0.2;peach 0.9 9.5 0.3;pear 0.4 15 0.1;kiwi 1.1 15 0.5;watermelon 0.6 7.6 0.2;chia seed 17 42 31;pumpkin seed 30 11 49;sunflower seed 21 20 51`.split(';').map((l) => { const m = /^(.+) ([\d.]+) ([\d.]+) ([\d.]+)$/.exec(l)!; return [m[1]!, { protein: +m[2]!, carbs: +m[3]!, fat: +m[4]! }]; }));
const otherFor = (i: Ingredient) => (i.custom ? OTHER[singular(normalize(i.name))] ?? OTHER[singular(normalize(i.one))] : undefined);

/** Units that stand for a weight of these only here: a spoon of dried oregano, the flesh of a lemon. */
const LIGHT: Record<string, Partial<Record<Unit, number>>> = {
  garlic: { clove: 5, tsp: 3, tbsp: 9, ml: 0.57 }, ginger: { tsp: 2, tbsp: 6, pcs: 30, ml: 0.4 }, lemon: { pcs: 60, tsp: 5, tbsp: 15, ml: 1 }, lime: { pcs: 45, tsp: 5, tbsp: 15, ml: 1 }, tortillas: { pcs: 28 }, chili: { pcs: 15, tsp: 3, tbsp: 9 },
  sesame_oil: { tsp: 4.6, tbsp: 13.8, ml: 0.92 }, chili_oil: { tsp: 4.6, tbsp: 13.8, ml: 0.92 }, bagel_seasoning: { tsp: 3, tbsp: 9 }, chili_flakes: { tsp: 1.8, tbsp: 5.4 }, zaatar: { tsp: 2.5, tbsp: 7.5 }, oregano: { tsp: 1, tbsp: 3 }, thyme: { tsp: 1, tbsp: 2.4 }, rosemary: { tsp: 1, tbsp: 2 },
  garlic_powder: { tsp: 3.1, tbsp: 9.3 }, onion_powder: { tsp: 2.4, tbsp: 7.2 }, cayenne: { tsp: 1.8, tbsp: 5.3 }, bay_leaf: { pcs: 0.3 }, hot_sauce: { tsp: 5, tbsp: 15, ml: 1 }, molokhia: { handful: 30 }, pomegranate: { pcs: 170, tbsp: 11 },
  ...Object.fromEntries(['parsley', 'cilantro', 'basil', 'mint', 'dill'].map((id) => [id, { handful: 15, tbsp: 3, tsp: 1, ml: 0.1 }])),
};

/** The weight of an amount, or null when there is no fair way to tell. */
export function gramsIn(i: Ingredient, m: Measure): number | null {
  if (!m.qty) return 0;
  const known = inGrams(i.id, m) ?? (LIGHT[i.id]?.[m.unit] ? m.qty * LIGHT[i.id]![m.unit]! : null);
  if (known !== null) return known;
  const [, perMl, each] = otherFor(i) ?? [0];
  const ml = { ml: 1, tsp: 5, tbsp: 15 }[m.unit as string];
  return ml && perMl ? m.qty * ml * perMl : m.unit === 'pcs' && each ? m.qty * each : null;
}

/** Calories in 100 g, when known. For their own ingredients people can fill it in. */
export const kcalPer100 = (i: Ingredient): number | undefined => i.kcal ?? kcal[i.id] ?? otherFor(i)?.[0];
/** Protein, carbohydrates and fat in 100 g, when known. */
export const macrosPer100 = (i: Ingredient): Macros | undefined => i.macros ?? macros[i.id] ?? (i.custom ? OTHER_MACROS[singular(normalize(i.name))] ?? OTHER_MACROS[singular(normalize(i.one))] : undefined);
export function macrosIn(i: Ingredient, m: Measure): Macros | null {
  const per = macrosPer100(i);
  const grams = per ? gramsIn(i, m) : null;
  return per && grams !== null ? { protein: (grams * per.protein) / 100, carbs: (grams * per.carbs) / 100, fat: (grams * per.fat) / 100 } : null;
}
export const addMacros = (list: Macros[]): Macros => list.reduce((a, b) => ({ protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }), { protein: 0, carbs: 0, fat: 0 });
/** "Protein 12 g, carbs 40 g, fat 8 g". Less than half a gram is none. */
export const macroText = (m: Macros): string => `Protein ${Math.round(m.protein)} g, carbs ${Math.round(m.carbs)} g, fat ${Math.round(m.fat)} g`;
/** For one serving, like `kcalOf`, and under the same conditions. */
export function macrosOf(r: ResolvedRecipe, engine: Engine): Macros | null {
  if (!kcalOf(r, engine)) return null;
  const sum = addMacros(r.lines.flatMap((l) => l.amounts).flatMap((a) => macrosIn(engine.ingredient(a.id), a) ?? []));
  return { protein: sum.protein / r.servings, carbs: sum.carbs / r.servings, fat: sum.fat / r.servings };
}
export function kcalIn(i: Ingredient, m: Measure): number | null {
  const per = kcalPer100(i);
  const grams = per === undefined ? null : per === 0 ? 0 : gramsIn(i, m);
  return grams === null ? null : (grams * per!) / 100;
}

/** 37 is really "about 35", and 412 "about 410". */
export const roundKcal = (n: number): number => (n < 10 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10);

/** For one serving, with the swaps that are in it. What couldn't be counted is named instead of being left out in silence. */
export function kcalOf(r: ResolvedRecipe, engine: Engine): { perServing: number; unknown: Ingredient[] } | null {
  let sum = 0;
  const unknown: Ingredient[] = [];
  for (const a of r.lines.flatMap((l) => l.amounts)) {
    const i = engine.ingredient(a.id);
    const n = kcalIn(i, a);
    // A spice without an amount changes nothing. Anything else without one does.
    if (n === null || (!a.qty && i.category !== 'spices' && kcalPer100(i) !== 0)) unknown.push(i); else sum += n;
  }
  const counted = r.lines.flatMap((l) => l.amounts).length - unknown.length;
  return sum > 0 && counted > unknown.length ? { perServing: sum / r.servings, unknown } : null;
}

/** Foods bought and counted one by one. Heavier ones, such as a cabbage, are easier to weigh. */
const WHOLE = new Set(['onion', 'tomato', 'potato', 'carrot', 'bell_pepper', 'zucchini', 'cucumber', 'eggplant', 'leek', 'celery', 'banana', 'apple', 'orange', 'mango', 'avocado', 'sweet_potato', 'beetroot', 'spring_onion', 'shallot', 'pomegranate']);
const LEAVES = new Set(['parsley', 'cilantro', 'basil', 'mint', 'dill']);
/** Measured with a spoon or a cup because they flow. */
const POURED = new Set(['oil', 'honey', 'yogurt', 'milk', 'cream', 'coconut_milk', 'stock', 'soy_sauce', 'vinegar', 'tahini', 'harissa', 'mustard', 'mayonnaise', 'tomato_paste', 'peanut_butter', 'sesame_oil', 'chili_oil', 'lemon', 'lime', 'chicken_stock', 'beef_stock', 'pesto', 'ketchup', 'hot_sauce', 'maple_syrup', 'coconut_oil', 'sour_cream', 'vanilla']);

/** A cup of something solid says little in a shop: "1 cup shredded carrots" is 1 1/2 carrots, and "4 cups shredded cabbage" 380 g. */
export function solidAmount(id: string, ml: number, cut = false): Measure | null {
  if (!ml || POURED.has(id)) return null;
  if (LEAVES.has(id)) return { qty: Math.max(0.5, Math.round((ml / 60) * 2) / 2), unit: 'handful', approx: true };
  const per = density[id] ?? (cut && id.startsWith('my_') ? 0.55 : undefined);
  if (!per) return null;
  const grams = ml * per;
  const each = WHOLE.has(id) ? weights[id]?.pcs : undefined;
  if (each) {
    const n = grams / each;
    const step = n < 1 ? 4 : n < 4 ? 2 : 1;
    const qty = Math.round(n * step) / step;
    if (qty && Math.abs(qty - n) <= n * 0.2) return { qty, unit: 'pcs', approx: true };
  }
  const step = grams >= 100 ? 10 : 5;
  return { qty: Math.max(5, Math.round(grams / step) * step), unit: 'g', approx: true };
}
