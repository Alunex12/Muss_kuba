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
  turmeric: 312, ground_coriander: 298, garam_masala: 379, chili_flakes: 318, zaatar: 300, cardamom: 311,
};

/** Common foods the app has no entry for. They turn up in recipes people add. [calories in 100 g, grams in 1 ml, grams in one] */
const OTHER: Record<string, [kcal: number, perMl?: number, each?: number]> = {
  'sour cream': [198, 0.97], 'garlic powder': [331, 0.62], 'onion powder': [341, 0.48], 'chili powder': [282, 0.54], 'fish sauce': [35, 1.2], 'maple syrup': [260, 1.33], 'vanilla extract': [288, 0.88],
  'rice vinegar': [18, 1], 'balsamic vinegar': [88, 1.07], 'coconut oil': [892, 0.92], 'icing sugar': [389, 0.5], kale: [35, 0.09], shallot: [72, 0.67, 30], pineapple: [50, 0.7], blueberry: [57, 0.62], raspberry: [52, 0.52], cashew: [553, 0.57], pistachio: [560, 0.52],
  hazelnut: [628, 0.57], pecan: [691, 0.42], peanut: [570, 0.62], barley: [352, 0.83], cod: [82], 'minced turkey': [148], water: [0, 1], 'ground ginger': [335, 0.36], nutmeg: [525, 0.47], 'black sesame seed': [573, 0.6],
  radish: [16, 0.49, 15], fennel: [31, 0.37, 230], asparagus: [20, 0.57, 16], grape: [69, 0.64, 5], peach: [39, 0.65, 150], pear: [57, 0.6, 178], kiwi: [61, 0.76, 75], watermelon: [30, 0.64], breadcrumb: [395, 0.45], ketchup: [101, 1.1], 'chia seed': [486, 0.68], 'pumpkin seed': [559, 0.5], 'sunflower seed': [584, 0.58],
};
const otherFor = (i: Ingredient) => (i.custom ? OTHER[singular(normalize(i.name))] ?? OTHER[singular(normalize(i.one))] : undefined);

/** Units that stand for a weight of these only here: a spoon of dried oregano, the flesh of a lemon. */
const LIGHT: Record<string, Partial<Record<Unit, number>>> = {
  garlic: { clove: 5, tsp: 3, tbsp: 9, ml: 0.57 }, ginger: { tsp: 2, tbsp: 6, pcs: 30, ml: 0.4 }, lemon: { pcs: 60, tsp: 5, tbsp: 15, ml: 1 }, lime: { pcs: 45, tsp: 5, tbsp: 15, ml: 1 }, tortillas: { pcs: 28 }, chili: { pcs: 15, tsp: 3, tbsp: 9 },
  sesame_oil: { tsp: 4.6, tbsp: 13.8, ml: 0.92 }, chili_oil: { tsp: 4.6, tbsp: 13.8, ml: 0.92 }, bagel_seasoning: { tsp: 3, tbsp: 9 }, chili_flakes: { tsp: 1.8, tbsp: 5.4 }, zaatar: { tsp: 2.5, tbsp: 7.5 }, oregano: { tsp: 1, tbsp: 3 }, thyme: { tsp: 1, tbsp: 2.4 }, rosemary: { tsp: 1, tbsp: 2 },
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
const WHOLE = new Set(['onion', 'tomato', 'potato', 'carrot', 'bell_pepper', 'zucchini', 'cucumber', 'eggplant', 'leek', 'celery', 'banana', 'apple', 'orange', 'mango', 'avocado', 'sweet_potato', 'beetroot', 'spring_onion']);
const LEAVES = new Set(['parsley', 'cilantro', 'basil', 'mint', 'dill']);
/** Measured with a spoon or a cup because they flow. */
const POURED = new Set(['oil', 'honey', 'yogurt', 'milk', 'cream', 'coconut_milk', 'stock', 'soy_sauce', 'vinegar', 'tahini', 'harissa', 'mustard', 'mayonnaise', 'tomato_paste', 'peanut_butter', 'sesame_oil', 'chili_oil', 'lemon', 'lime']);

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
