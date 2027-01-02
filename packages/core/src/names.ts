import type { Unit } from './types.ts';

/** What counts as the same ingredient. Edit these lists when two names should, or shouldn't, be merged. */

export const normalize = (t: string): string =>
  // Arabic is compared without its short vowels, its kinds of alef and the article: "البصل" is "بصل".
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655\u0640]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/(^|\s)ال(?=\p{L}{3})/gu, '$1').replace(/œ/g, 'oe').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
export const singular = (w: string): string => w.replace(/oes$/, 'o').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

/** One letter wrong, missing or swapped. Only used for longer words. */
export function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0;
  while (a[i] === b[i] && i < a.length) i += 1;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** Only says what was done to it: "chopped onion" is an onion. */
const PREPARED = new Set(('uncooked thawed deveined shelled blanched unpeeled smashed squeezed crusty warmed chunk chunks segment segments wedge wedges chopped diced sliced minced grated crushed peeled cubed shredded beaten cooked boiled roasted toasted separated crumbled softened melted trimmed halved quartered julienned ' +
  'rinsed drained washed seeded deseeded pitted torn cut mashed whisked sifted packed heaped level leftover thinly thickly coarsely finely roughly lightly freshly ' +
  'hache hachee haches hachees rape rapee rapes rapees emince emincee eminces emincees coupe coupee coupes coupees cuit cuite cuits cuites fondu fondue battu battus pele pelee peles pelees ' +
  'مفروم مفرومه مقطع مقطعه مبشور مبشوره مهروس مهروسه مقشر مقشره مسلوق مسلوقه مغسول مغسوله ناعم ناعما مكعبات شرائح').split(' '));
/** Says which kind, but the app keeps one entry for all of them. Applies to the app's own ingredients only. */
const KIND = new Set(('fresh extra-virgin low-sodium reduced-sodium low sodium reduced store-bought homemade sharp mature mild starchy floury waxy unsweetened sweet full-fat whole-milk pre-shredded pre-grated shredded neutral cooking frozen lean good quality any color colour pre fire fire-roasted iodized flaky fine-grain half-moons stem stems small medium large big ripe red yellow green orange boneless skinless breast breasts thigh thighs fillet fillets leaf leaves dried ground extra virgin plain natural greek unsalted salted whole raw organic baby ' +
  'basmati jasmine long-grain firm hot cold warm free-range sprig sprigs all-purpose granulated white sea kosher table fine coarse frais fraiche fraiches gros grosse petit petite petits petites moulu moulue entier entiere bio nature blanc blanche طازج طازجه كبير كبيره صغير صغيره متوسط متوسطه مطحون مطحونه').split(' '));
/** Look like a plain ingredient with a harmless word, but are something else. */
const DIFFERENT = new Set(['hot pepper', 'hot peppers', 'dried tomato', 'dried tomatoes', 'dried coriander', 'ground coriander', 'white pepper', 'crushed red pepper', 'dried ginger', 'ground ginger', 'green tomatoes', 'baby corn']);
/** Too vague to identify an ingredient, though fine for searching. */
export const VAGUE = new Set(['cheese', 'fromage', 'herbs', 'broth', 'bouillon', 'breast', 'thigh', 'poultry']);

/** One name for ingredients the app has no entry for. The first name is the one shown. */
const SAME: string[][] = [
  ['spring onion', 'green onion', 'scallion', 'salad onion', 'cebette', 'oignon nouveau', 'cive'], ['chili', 'chilli', 'chile', 'chilli pepper', 'chili pepper', 'hot pepper', 'piment'],
  ['chili flakes', 'chilli flakes', 'red pepper flakes', 'crushed red pepper', 'piment en flocon'], ['arugula', 'rocket', 'roquette'], ['harissa', 'harissa paste'], ['miso', 'miso paste'],
  ['tahini', 'tahini paste', 'tahina', 'tahin', 'puree de sesame', 'sesame paste', 'pate de sesame', 'creme de sesame'], ['pesto', 'pesto sauce'], ['gochujang', 'gochujang paste'], ['sriracha', 'sriracha sauce'], ['shallot', 'echalote'],
  ['bicarbonate of soda', 'baking soda', 'bicarbonate de soude', 'bicarbonate'], ['ground coriander', 'dried coriander', 'coriander powder'], ['ground ginger', 'dried ginger', 'ginger powder'],
  ['mozzarella', 'mozzarella cheese'], ['ricotta', 'ricotta cheese'], ['sour cream', 'soured cream'], ['green beans', 'french beans', 'haricots verts', 'haricot vert'], ['sweetcorn', 'corn', 'corn kernels', 'mais'],
  ['icing sugar', 'powdered sugar', 'confectioners sugar', 'sucre glace'], ['vanilla extract', 'vanilla essence', 'vanilla', 'extrait de vanille'], ['sun-dried tomatoes', 'dried tomatoes', 'sundried tomatoes', 'tomates sechees'],
  ['orange', 'oranges'], ['water', 'eau'], ['lamb', 'agneau'], ['thyme', 'thym'], ['rosemary', 'romarin'], ['mint', 'menthe', 'mint leaves'], ['bay leaf', 'laurier', 'feuille de laurier'],
];
const canon = new Map(SAME.flatMap(([first, ...rest]) => [first!, ...rest].map((n) => [singular(normalize(n)), first!] as const)));

/** Names of two words and more that a narrow column breaks in half, though the app has no entry for them. */
const COMPOUND = new Set(['rice vinegar', 'white vinegar', 'wine vinegar', 'white wine vinegar', 'red wine vinegar', 'balsamic vinegar', 'garlic powder', 'onion powder', 'chili powder', 'chilli powder', 'cayenne pepper', 'fish sauce', 'oyster sauce', 'hot sauce', 'hoisin sauce', 'worcestershire sauce',
  'maple syrup', 'coconut oil', 'avocado oil', 'sunflower oil', 'canola oil', 'pumpkin seeds', 'chia seeds', 'sunflower seeds', 'mustard seeds', 'cream of tartar', 'almond milk', 'oat milk', 'soy milk', 'almond flour', 'rice flour', 'orange juice', 'apple juice', 'bean sprouts', 'bay leaves', 'celery seeds', 'celery salt', 'garlic salt'].map((n) => singular(normalize(n))));
export const isCompound = (name: string): boolean => { const n = singular(without(PREPARED, bareName(name))); return COMPOUND.has(n) || canon.has(n); };
/** Words that only make sense in front of a food: "4 cups shredded", "1/2 cup sliced red". */
const NOUNS = new Set(['breast', 'breasts', 'thigh', 'thighs', 'fillet', 'fillets', 'leaf', 'leaves', 'sprig', 'sprigs', 'chunk', 'chunks', 'segment', 'segments', 'wedge', 'wedges', 'leftover']);
export const isUnfinished = (name: string): boolean => normalize(name).split(' ').every((w) => (PREPARED.has(w) || KIND.has(w) || /^(?:of|and|or|with|de|et|very|extra)$/.test(w)) && !NOUNS.has(w)) || /(?:\s(?:of|and|or|with|&|de|et)|-)$/i.test(name.trim());

/** Other words for the same food, such as "menthe" for mint. */
export const otherNames = (names: string[]): string[] => {
  const mine = new Set(names.map((n) => singular(normalize(n))));
  return SAME.filter((group) => group.some((n) => mine.has(singular(normalize(n))))).flat();
};

/** "oil for frying", "cilantro to serve": the purpose isn't part of the name. */
const PURPOSE = /\s+(?:for|to|pour)\s+(?:the\s+|la\s+|le\s+)?(?:deep[- ]|shallow[- ])?(?:frying|fry|cooking|searing|roasting|baking|serve|serving|garnish|garnishing|decorate|drizzling|drizzle|greasing|grease|brushing|dusting|sprinkling|coating|topping|finish|taste|pan|tin|cuisson|servir|decorer|gout|moule|friture)\b.*$/;
export const bareName = (name: string): string => normalize(name).replace(PURPOSE, '').replace(/^(?:some|a little|a few|extra|un peu de|quelques)\s+/, '').trim() || normalize(name);

/** Parts bought as the whole thing. */
export type Part = 'zest' | 'juice' | 'yolk' | 'white';
const PARTS: [RegExp, Part, string][] = [
  [/^(lemon|lime)s? (?:zest|rind|peel)$/, 'zest', '$1'], [/^(lemon|lime)s? juice$/, 'juice', '$1'], [/^egg yolks?$/, 'yolk', 'egg'], [/^egg whites?$/, 'white', 'egg'],
  [/^zestes? de citron vert$/, 'zest', 'lime'], [/^zestes? de citron$/, 'zest', 'lemon'], [/^jus de citron vert$/, 'juice', 'lime'], [/^jus de citron$/, 'juice', 'lemon'], [/^jaunes? d'(?:oe|œ)ufs?$/, 'yolk', 'egg'], [/^blancs? d'(?:oe|œ)ufs?$/, 'white', 'egg'],
];
export function partOf(name: string): { whole: string; part: Part } | null {
  const n = without(PREPARED, bareName(name));
  for (const [re, part, whole] of PARTS) if (re.test(n)) return { whole: n.replace(re, whole), part };
  return null;
}

function without(words: Set<string>, n: string): string {
  const left = n.split(' ').filter((w) => !words.has(w)).join(' ');
  return left || n;
}

/** Names to look up in the catalog, most exact first. */
export function namesToTry(name: string): string[] {
  const full = normalize(name);
  const n = bareName(name);
  const cooked = without(PREPARED, n);
  const known = canon.get(singular(cooked));
  const whole = partOf(name)?.whole;
  const loose = DIFFERENT.has(cooked) || known ? [] : [n.split(' ').filter((w) => !PREPARED.has(w) && !KIND.has(w)).join(' ')];
  return [...new Set([full, n, cooked, ...(known ? [normalize(known)] : []), ...(whole ? [whole] : []), ...loose].map(singular).filter(Boolean))];
}

/** The name for an ingredient the app doesn't know, without how it was cut. */
export const properName = (name: string): string => canon.get(singular(without(PREPARED, bareName(name)))) ?? without(PREPARED, bareName(name));

/** The same name with the spelling, accents and capitals it was typed with. Words SHOUTED on a poster are the exception. */
export function shownName(name: string): string {
  const plain = without(PREPARED, bareName(name));
  if (canon.has(singular(plain))) return canon.get(singular(plain))!;
  const typed = (/\p{Ll}/u.test(name) ? name : name.toLowerCase()).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const word of plain.split(' ')) {
    const at = typed.findIndex((t) => normalize(t) === word);
    if (at < 0) return plain;
    out.push(typed[at]!);
    typed.splice(0, at + 1);
  }
  return out.join(' ');
}

const ML: Partial<Record<Unit, number>> = { ml: 1, tsp: 5, tbsp: 15 };
/** Grams in one millilitre. Rounded kitchen averages. */
export const density: Record<string, number> = {
  flour: 0.53, sugar: 0.85, rice: 0.8, oats: 0.4, cornstarch: 0.55, baking_powder: 0.9, butter: 0.95, oil: 0.92, honey: 1.42, yogurt: 1.03, milk: 1.03, cream: 1, tomato_paste: 1.1, peanut_butter: 1.05,
  coconut_milk: 1, stock: 1, couscous: 0.75, bulgur: 0.75, quinoa: 0.75, brown_lentils: 0.85, tahini: 0.95, harissa: 1, mustard: 1.05, mayonnaise: 0.95, almonds: 0.6, walnuts: 0.45, sesame_seeds: 0.6, chocolate: 0.7, cocoa: 0.42, vanilla_sugar: 0.85, brown_sugar: 0.85, raisins: 0.65, yeast: 0.62, baking_soda: 0.92, peas: 0.6, sweetcorn: 0.68, cherry_tomatoes: 0.62, ricotta: 1, cream_cheese: 0.97, mozzarella: 0.47, turmeric: 0.6, ground_coriander: 0.4, garam_masala: 0.45, cardamom: 0.4, strawberry: 0.6, olives: 0.57, soy_sauce: 1.15, vinegar: 1, salt: 1.2, parmesan: 0.4,
  chicken_stock: 1, beef_stock: 1, pesto: 1, ketchup: 1.1, maple_syrup: 1.33, coconut_oil: 0.92, sour_cream: 0.97, vanilla: 0.88, icing_sugar: 0.5, breadcrumbs: 0.45, pistachios: 0.52, coconut: 0.36, semolina: 0.7, kale: 0.09, shallot: 0.67, gnocchi: 0.65, hot_sauce: 1,
  // Cut the usual way: diced, sliced or shredded.
  onion: 0.6, tomato: 0.75, potato: 0.63, carrot: 0.46, bell_pepper: 0.5, mushroom: 0.3, spinach: 0.13, zucchini: 0.5, broccoli: 0.38, eggplant: 0.34, leek: 0.37, cucumber: 0.5, spring_onion: 0.42, cabbage: 0.3, lettuce: 0.2, cauliflower: 0.45, green_beans: 0.42, sweet_potato: 0.56, pumpkin: 0.58, okra: 0.42, celery: 0.42, beetroot: 0.7, avocado: 0.63, arugula: 0.08,
  orange: 0.75, mango: 0.69, dates: 0.62, banana: 0.63, apple: 0.5, chicken: 0.58, beef: 0.95, lamb: 0.95, shrimp: 0.6, tofu: 1, chickpeas: 0.68, beans: 0.72, white_beans: 0.75, fava_beans: 0.72, pasta: 0.42, halloumi: 0.55, bread: 0.19, lentils: 0.85, cheddar: 0.45, feta: 0.6, cumin: 0.45, paprika: 0.46, cinnamon: 0.5, pepper: 0.46, curry_powder: 0.42,
};
/** Grams in one piece, slice, can or handful. Rounded averages. */
export const weights: Record<string, Partial<Record<Unit, number>>> = {
  onion: { pcs: 110 }, tomato: { pcs: 120 }, potato: { pcs: 170 }, carrot: { pcs: 70 }, bell_pepper: { pcs: 160 }, mushroom: { pcs: 18, handful: 70 }, spinach: { handful: 30 }, zucchini: { pcs: 200 }, broccoli: { pcs: 350 },
  eggplant: { pcs: 300 }, leek: { pcs: 180 }, cucumber: { pcs: 300 }, banana: { pcs: 120 }, apple: { pcs: 180 }, egg: { pcs: 50 }, chicken: { pcs: 150 }, salmon: { pcs: 150 }, bread: { slice: 35 },
  cherry_tomatoes: { pcs: 15 }, cabbage: { pcs: 900 }, lettuce: { pcs: 300, handful: 25 }, arugula: { handful: 20 }, cauliflower: { pcs: 600 }, sweet_potato: { pcs: 200 }, celery: { pcs: 50 }, beetroot: { pcs: 80 }, avocado: { pcs: 150 }, orange: { pcs: 150 }, strawberry: { pcs: 14 }, mango: { pcs: 220 }, dates: { pcs: 15 }, white_fish: { pcs: 150 }, pita: { pcs: 65 },
  white_beans: { can: 240 }, fava_beans: { can: 240 }, sweetcorn: { can: 285 }, steak: { pcs: 200 }, spring_onion: { pcs: 15 },
  shallot: { pcs: 30 }, kale: { handful: 20, pcs: 20 }, burrata: { pcs: 125 }, pomegranate: { pcs: 170 }, pistachios: { handful: 30 },
  canned_tomatoes: { can: 400 }, chickpeas: { can: 240 }, beans: { can: 240 }, tuna: { can: 110 }, coconut_milk: { can: 400 }, cheddar: { slice: 20 },
};
/** Better counted than weighed: how much of the first unit each other unit is. */
const COUNTED: Record<string, { in: Unit; is: Partial<Record<Unit, number>> }> = {
  garlic: { in: 'clove', is: { clove: 1, tsp: 1, tbsp: 3, g: 1 / 5 } },
  lemon: { in: 'pcs', is: { pcs: 1, tsp: 5 / 45, tbsp: 15 / 45, ml: 1 / 45 } }, lime: { in: 'pcs', is: { pcs: 1, tsp: 5 / 30, tbsp: 15 / 30, ml: 1 / 30 } },
  parsley: { in: 'handful', is: { handful: 1, tbsp: 0.25, tsp: 0.08, g: 1 / 15 } }, cilantro: { in: 'handful', is: { handful: 1, tbsp: 0.25, tsp: 0.08, g: 1 / 15 } }, basil: { in: 'handful', is: { handful: 1, tbsp: 0.25, tsp: 0.08, g: 1 / 15 } }, mint: { in: 'handful', is: { handful: 1, tbsp: 0.25, tsp: 0.08, g: 1 / 15 } }, dill: { in: 'handful', is: { handful: 1, tbsp: 0.25, tsp: 0.08, g: 1 / 15 } },
};

export interface Measure { qty: number; unit: Unit; approx?: boolean }

/** The same amount in grams, when there is a fair way to tell. */
export function inGrams(id: string, { qty, unit }: Measure): number | null {
  if (unit === 'g') return qty;
  if (weights[id]?.[unit]) return qty * weights[id][unit];
  return ML[unit] && density[id] ? qty * ML[unit] * density[id] : null;
}

/** Adds two amounts of one ingredient. Null when they can't be compared, so nothing is guessed or lost in silence. */
export function addAmounts(id: string, a: Measure, b: Measure): Measure | null {
  const approx = a.approx || b.approx ? { approx: true } : {};
  if (!b.qty) return a;
  if (!a.qty) return b;
  if (a.unit === b.unit) return { qty: a.qty + b.qty, unit: a.unit, ...approx };
  if (ML[a.unit] && ML[b.unit]) {
    const unit: Unit = a.unit === 'ml' || b.unit === 'ml' ? 'ml' : 'tsp';
    return { qty: (a.qty * ML[a.unit]! + b.qty * ML[b.unit]!) / ML[unit]!, unit, ...approx };
  }
  const counted = COUNTED[id];
  if (counted?.is[a.unit] && counted.is[b.unit]) return { qty: a.qty * counted.is[a.unit]! + b.qty * counted.is[b.unit]!, unit: counted.in, approx: true };
  const [x, y] = [inGrams(id, a), inGrams(id, b)];
  return x !== null && y !== null ? { qty: x + y, unit: 'g', approx: true } : null;
}

/** "Finely chopped", "peeled and cubed": how something is cut or prepared, and nothing else. */
export const sayHow = (t: string): boolean => { const w = normalize(t).split(/[\s-]+/); return w.length <= 7 && w.some((x) => PREPARED.has(x) && !/ly$/.test(x)) && w.every((x) => PREPARED.has(x) || /^(?:and|very|cut|into|in|half|wedges|cubes|strips|rings|rounds|florets|pieces|quarters|small|dice|dices|thin|bite-sized|bite|sized|et|en)$/.test(x)); };

/** Every word used in the lists above, for recognizing misread text. */
export const wordsWeKnow: string[] = [...PREPARED, ...KIND, ...SAME.flat()];

/** "1 tsp each salt, garlic powder & paprika" is three ingredients. */
export function splitEach(line: string): string[] {
  const t = line.replace(/^[\s\-–—•*·]+/, '');
  const each = /^([\d¼½¾⅓⅔⅛][\d\s./¼½¾⅓⅔⅛-]*(?:tsps?|tbsps?|teaspoons?|tablespoons?|cups?|g|ml|pinch(?:es)?)?)\s+each(?:\s+of)?\s*:?\s+(.+)$/i.exec(t);
  if (each) {
    const names = each[2]!.split(/\s*,\s*(?:and\s+)?|\s*&\s*|\s+and\s+/i).map((n) => n.trim()).filter(Boolean);
    if (names.length > 1) return names.map((n) => `${each[1]!.trim()} ${n}`);
  }
  return [line];
}

/** "Salt & pepper to taste" is two ingredients. */
export function splitPair(line: string): string[] {
  const t = line.replace(/^[\s\-–—•*·]+/, '');
  const m = /^((?:sea |kosher |fine |coarse |gros )?(?:salt|sel))\s*(?:&|\+|,|\/|and|et)\s*((?:freshly )?(?:ground )?(?:black |cracked |noir )?(?:pepper|poivre)(?: noir)?)\b[^\d]*$/i.exec(t);
  return m ? [m[1]!, m[2]!.replace(/^(?:freshly )?(?:ground )?(?:cracked )?/i, '')] : [line];
}
