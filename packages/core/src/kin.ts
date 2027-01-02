import { hintedTraits, matchIngredient } from './import.ts';
import { normalize } from './names.ts';
import type { Catalog, Ingredient, Substitution, Trait } from './types.ts';

/**
 * Foods that can stand in for each other, so an ingredient from someone's own recipe also has a swap, and something unusual at home gets used.
 * Each family names the app's own foods, most typical first, and the words that place any other food in it.
 */
interface Family { ids: string[]; words?: RegExp; icon: string; note: string; close: number }
const w = (s: string) => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, 'iu');
const TASTE = 'It’s close, but not the same. Taste, and adjust the salt.';
const families: Family[] = [
  { ids: ['mozzarella', 'burrata'], words: w('mozzarella|burrata|stracciatella|provolone|scamorza|bocconcini|akkawi'), icon: 'art:mozzarella', note: 'A mild, milky cheese in the same place. Taste, and add a pinch of salt if needed.', close: 0.8 },
  { ids: ['cheddar'], words: w('cheddar|gouda|gruy[eè]re|emmental|comt[ée]|edam|monterey jack|pepper jack|colby|raclette|swiss cheese|cantal|roumy|rumi|kashkaval|cheese blend'), icon: 'art:cheddar', note: 'Another cheese that melts well. They differ in how salty they are.', close: 0.8 },
  { ids: ['parmesan'], words: w('pecorino|grana|asiago|manchego|piave'), icon: 'art:parmesan', note: 'Another hard cheese for grating. Start with a little less, and taste.', close: 0.85 },
  { ids: ['feta'], words: w('feta|goats?[’\']? cheese|ch[eè]vre|queso fresco|cotija|domiati|istanbuli|ricotta salata'), icon: 'art:feta', note: 'It crumbles in the same way. Check how salty it is first.', close: 0.75 },
  { ids: ['cream'], words: w('cr[eè]me fra[iî]che|mascarpone|cream|qeshta|kaymak|ashta'), icon: 'art:cream', note: 'Stir it in on low heat. Loosen it with a little milk if it is thicker.', close: 0.75 },
  { ids: ['yogurt', 'sour_cream'], words: w('sour cream|skyr|labneh|greek yogh?urt|yogh?urt|kefir|fromage blanc|quark|buttermilk'), icon: 'art:yogurt', note: 'Just as tangy. Take the pan off the heat before you stir it in.', close: 0.85 },
  { ids: ['onion', 'shallot', 'leek', 'spring_onion'], words: w('shallots?|onions?|leeks?|chives'), icon: 'art:onion', note: 'From the same family. Go by volume, and cook until soft.', close: 0.75 },
  { ids: ['spinach', 'kale', 'molokhia'], words: w('kale|chard|collards?|collard greens|mustard greens|beet greens|bok choy|pak choi|spring greens|blettes?'), icon: 'art:spinach', note: 'Tougher leaves need a few minutes more, and tender ones less.', close: 0.75 },
  { ids: ['lettuce', 'arugula'], words: w('lettuce|salad leaves|baby greens|watercress|endives?|radicchio|mesclun|lamb[’\']s lettuce|m[aâ]che'), icon: 'art:lettuce', note: 'Other salad leaves work too. Some are more peppery or bitter.', close: 0.8 },
  { ids: ['walnuts', 'almonds', 'pistachios'], words: w('pecans?|hazelnuts?|noisettes?|cashews?|macadamias?(?: nuts)?|pine nuts?|pignons?|brazil nuts?|noix de (?:cajou|p[ée]can)'), icon: 'emoji:🌰', note: 'Another nut with the same crunch. Toast them for a minute first.', close: 0.75 },
  { ids: ['honey', 'maple_syrup'], words: w('maple syrup|agave(?: syrup| nectar)?|date syrup|golden syrup|molasses|dibs|sirop d[’\'](?:[ée]rable|agave)'), icon: 'art:honey', note: 'Just as sweet, with a flavor of its own.', close: 0.85 },
  { ids: ['vinegar'], words: w('[\\p{L}]+ vinegar|vinaigre(?: .+)?'), icon: 'art:vinegar', note: 'Vinegars differ in strength. Add it little by little.', close: 0.75 },
  { ids: ['chicken_stock', 'stock', 'beef_stock'], words: w('stock|broth|bouillon|fumet'), icon: 'art:stock', note: 'Another stock works. Check how salty it is before adding more.', close: 0.85 },
  { ids: ['white_fish'], words: w('sea ?bass|sea bream|halibut|snapper|monkfish|pollock|sole|turbot|bar|dorade|lieu|merlu|denis|bouri|mullet|perch|cod|haddock'), icon: 'art:white_fish', note: 'Another white fish. Thin fillets are done sooner.', close: 0.85 },
  { ids: ['salmon'], words: w('trout|arctic char|truite'), icon: 'art:salmon', note: 'Another oily fish, cooked the same way.', close: 0.85 },
  { ids: ['beef', 'lamb'], words: w('(?:ground|minced?) (?:turkey|veal|chicken|meat|lamb|beef)|(?:turkey|veal|chicken) mince|viande hach[ée]e'), icon: 'art:beef', note: 'Cook any minced meat until there is no pink left.', close: 0.8 },
  { ids: ['oil', 'coconut_oil'], words: w('(?:canola|rapeseed|sunflower|corn|avocado|grapeseed|vegetable|soybean) oil|ghee|huile d[e’\'].+'), icon: 'art:oil', note: 'Any cooking fat does the same job here.', close: 0.85 },
  { ids: ['chili_flakes', 'cayenne'], words: w('aleppo pepper|gochugaru|urfa biber|espelette|chil[il]+ flakes'), icon: 'art:chili_flakes', note: 'Heat differs a lot. Start with half, and taste.', close: 0.8 },
  { ids: ['beans', 'white_beans', 'chickpeas'], words: w('(?:pinto|kidney|borlotti|navy|haricot|lima|pink|cranberry|black|white) beans?|black[- ]eyed peas|flageolets?|lupini'), icon: 'art:beans', note: 'Another bean, drained and rinsed, keeps the dish as filling.', close: 0.8 },
  { ids: ['parsley', 'cilantro', 'basil', 'mint', 'dill'], words: w('chives|tarragon|chervil|estragon|ciboulette|cerfeuil|marjoram'), icon: 'art:parsley', note: 'A different fresh herb. It changes the flavor, so start with less.', close: 0.65 },
  { ids: ['pita', 'bread'], words: w('naans?|flatbreads?|lavash|focaccia|ciabatta|brioche|bagels?|buns?|rolls?'), icon: 'art:bread', note: 'Other bread does the same job. Thin ones toast faster.', close: 0.75 },
  { ids: ['sugar', 'brown_sugar'], words: w('(?:coconut|palm|cane|demerara|muscovado|turbinado|golden) sugar|jaggery|panela'), icon: 'art:sugar', note: 'Use the same amount. Darker sugar tastes of caramel.', close: 0.85 },
  { ids: ['hot_sauce', 'harissa'], words: w('sriracha|gochujang|sambal(?: oelek)?|chipotle(?: sauce| paste)?|shatta|chil[il]+ (?:paste|garlic sauce)'), icon: 'art:hot_sauce', note: 'They differ in heat. Start with half, and taste.', close: 0.7 },
  { ids: ['strawberry'], words: w('raspberr(?:y|ies)|blueberr(?:y|ies)|blackberr(?:y|ies)|cherr(?:y|ies)|framboises?|myrtilles?|m[uû]res?|cerises?'), icon: 'art:strawberry', note: 'Other berries work. Sweeten to taste.', close: 0.75 },
  { ids: ['pasta', 'gnocchi'], words: w('ravioli|tortellini|cavatelli|cavatappi|ditalini|conchiglie|shells|ziti|pappardelle|angel hair|freekeh pasta'), icon: 'art:pasta', note: 'Cook it as its own packet says, because times differ.', close: 0.8 },
  { ids: ['turkey_bacon'], words: w('pancetta|prosciutto|guanciale|lardons?|bacon|ham|pastrami|jambon|basterma|pastirma|chorizo|salami'), icon: 'art:turkey_bacon', note: 'Smoky and salty in the same way. Fry it with a little oil, because it is leaner.', close: 0.75 },
];
const notThese = /\b(?:ice cream|cream of|cream soda|coconut cream|creamer|cream crackers?|peanut butter|onion (?:powder|soup)|stock cube|fish stock|cheesecake)\b/i;

function familyOf(i: Ingredient): Family | undefined {
  const own = families.find((f) => f.ids.includes(i.id));
  if (own || !i.custom) return own;
  const n = normalize(i.name);
  return notThese.test(n) ? undefined : families.find((f) => f.words?.test(n) || f.words?.test(i.name));
}

/** The app's own food that comes closest: burrata is like mozzarella. */
export function closest(name: string, known: Ingredient[]): Ingredient | undefined {
  const own = known.filter((i) => !i.custom);
  const found = matchIngredient(own, name);
  if (found) return found;
  const f = familyOf({ id: '', name, one: name, many: name, category: 'cupboard', traits: [], custom: true });
  return f && own.find((i) => i.id === f.ids[0]);
}

/**
 * Swaps within a family, for the pairs that have no rule of their own. Only pairs with something from outside the app's own list,
 * or a food that has no swap yet, because those rules are written and tested by hand.
 */
export function kinSwaps(catalog: Catalog): Substitution[] {
  const has = new Set(catalog.substitutions.flatMap((s) => s.use.map((u) => `${s.for}>${u.id}`)));
  const ruled = new Set(catalog.substitutions.map((s) => s.for));
  const groups = new Map<Family, Ingredient[]>();
  for (const i of catalog.ingredients) { const f = familyOf(i); if (f) groups.set(f, [...(groups.get(f) ?? []), i]); }
  return [...groups].flatMap(([f, list]) => list.flatMap((a) => list.filter((b) => b !== a && !has.has(`${a.id}>${b.id}`) && (a.custom || b.custom || !ruled.has(a.id))).map((b): Substitution =>
    ({ id: `${a.id}>${b.id}@kin`, for: a.id, use: [{ id: b.id, ratio: 1 }], close: f.close - (f.ids.indexOf(b.id) > 0 ? 0.05 : 0), note: f.note }))));
}

/** Words that say what something looks like, for an icon. The first that fits is taken. */
const ICONS: [RegExp, string][] = [
  [w('pineapple|ananas'), 'emoji:🍍'], [w('coconut|coco'), 'emoji:🥥'], [w('blueberr(?:y|ies)|myrtilles?'), 'emoji:🫐'], [w('raspberr(?:y|ies)|framboises?|cranberr(?:y|ies)'), 'emoji:🍓'], [w('cherr(?:y|ies)|cerises?'), 'emoji:🍒'], [w('grapes?|raisins? frais'), 'emoji:🍇'], [w('peach(?:es)?|p[eê]ches?|apricots?|abricots?|nectarines?'), 'emoji:🍑'], [w('pears?|poires?'), 'emoji:🍐'], [w('kiwis?'), 'emoji:🥝'], [w('watermelon|past[eè]que'), 'emoji:🍉'], [w('melons?'), 'emoji:🍈'],
  [w('corn|ma[iï]s'), 'emoji:🌽'], [w('radish(?:es)?|radis|turnips?|navets?'), 'art:beetroot'], [w('asparagus|asperges?'), 'art:green_beans'], [w('artichokes?|artichauts?|fennel|fenouil'), 'emoji:🥬'], [w('chil[il]+(?:es)?|jalape[nñ]os?|habanero|piments?'), 'emoji:🌶️'], [w('seaweed|nori|algues?'), 'emoji:🌿'], [w('pickles?|gherkins?|capers?|cornichons?|c[aâ]pres?'), 'emoji:🥒'],
  [w('duck|goose|quail|pigeon|canard|turkey|dinde|drumsticks?'), 'emoji:🍗'], [w('ribs?|brisket|veal|shank|roast|chops?|cutlets?|veau|liver|foie|kidneys?|sausages?|merguez|sogok|saucisses?|meat|viande'), 'emoji:🥩'], [w('crabs?|crabe'), 'emoji:🦀'], [w('squid|calamari|octopus|calmars?|poulpe'), 'emoji:🦑'], [w('mussels?|clams?|oysters?|scallops?|moules'), 'emoji:🦪'], [w('fish|anchov(?:y|ies)|sardines?|mackerel|poisson|anchois|maquereau|thon'), 'emoji:🐟'],
  [w('cheese|fromage'), 'emoji:🧀'], [w('milk|lait'), 'emoji:🥛'], [w('margarine|ghee'), 'emoji:🧈'], [w('eggs?|oeufs?'), 'emoji:🥚'],
  [w('coffee|espresso|caf[ée]'), 'emoji:☕'], [w('tea|matcha|th[ée]'), 'emoji:🍵'], [w('chocolate|nutella|chocolat|candy|marshmallows?'), 'emoji:🍫'], [w('jam|jelly|confiture|syrup|sirop'), 'emoji:🍯'], [w('crackers?|biscuits?|cookies?|ladyfingers?|petit beurre'), 'emoji:🍪'],
  [w('wraps?|tortillas?|phyllo|filo|pastry|p[aâ]te feuillet[ée]e|dough'), 'emoji:🫓'], [w('croissants?'), 'emoji:🥐'], [w('dumplings?|wontons?'), 'emoji:🥟'], [w('freekeh|barley|farro|millet|buckwheat|orge|sarrasin|cereals?|granola|muesli'), 'emoji:🥣'],
  [w('peanuts?|cacahu[eè]tes?'), 'emoji:🥜'], [w('seeds?|graines?'), 'art:sesame_seeds'], [w('mushrooms?|shiitake|oyster mushrooms?|porcini|c[eè]pes?|girolles?'), 'art:mushroom'], [w('beans?|peas|haricots?|pois'), 'emoji:🫘'],
  [w('sauce|paste|p[aâ]te d[e’\']|relish|chutney|salsa|dressing'), 'jar:#C62F1C'], [w('oil|huile'), 'art:oil'], [w('powder|seasoning|spice|masala|poudre|[ée]pices?|pepper|poivre'), 'jar:#E8743B'], [w('leaves|herbs?|feuilles?|sprigs?'), 'emoji:🌿'],
];
/** An icon to start with for an ingredient the app has no drawing for. */
export function suggestIcon(name: string, traits: Trait[] = hintedTraits(name)): string {
  const f = familyOf({ id: '', name, one: name, many: name, category: 'cupboard', traits: [], custom: true });
  const hit = ICONS.find(([x]) => x.test(name) || x.test(normalize(name)))?.[1];
  // A family is the better likeness, except where a picture of the food itself exists.
  if (hit && (!f || hit.startsWith('emoji:🍒') || hit.startsWith('emoji:🫐') || hit.startsWith('emoji:🍓'))) return hit;
  return f?.icon ?? (traits.includes('fish') ? 'emoji:🐟' : traits.includes('shellfish') ? 'emoji:🦐' : traits.includes('meat') ? 'emoji:🥩' : traits.includes('dairy') ? 'emoji:🧀' : traits.includes('nuts') ? 'emoji:🌰' : 'jar:#1B3FAB');
}
