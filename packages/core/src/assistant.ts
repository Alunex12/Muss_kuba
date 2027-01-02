import { exclusionFor, mergeExclusions, vouched, whyBlocked, withExclusion, type Exclusion } from './allergens.ts';
import { amountFor, dietExcludes, formatAmount, formatQty, isBaking, isOne, joinWords, plainFractions, type Engine } from './engine.ts';
import { matchIngredient } from './import.ts';
import { cueText } from './cues.ts';
import { fromArabic } from './arabic.ts';
import { meanwhile } from './meanwhile.ts';
import { onlyDuration, timerAsk, type TimerAsk } from './timers.ts';
import { because, feelsOf, MOOD_ASK, moodAnswer, nextQuestion, questionFor, rank, type Candidate, type Mood } from './mood.ts';
import { isPast, soonIn, soonText, urgency, type Soon } from './soon.ts';
import { cookedAs, doneness, steakWarning } from './steak.ts';
import { addAmounts, density, inGrams, near, normalize, singular, weights } from './names.ts';
import type { Amount, Cue, Diet, Ingredient, Overrides, Preferences, Recipe, ResolvedLine, ResolvedRecipe, Substitution, Trait, Unit } from './types.ts';

/**
 * A small helper that answers questions about cooking and about the app. It works from rules and from the recipes on the
 * phone: no language model, no account, no connection. It says so when it doesn't know, and never makes up a recipe.
 */
export interface Context {
  engine: Engine;
  pantry: string[];
  prefs: Preferences;
  /** The dish on screen, and the step when cooking. */
  recipeId?: string;
  step?: number;
  servings?: number;
  /** Any number. Makes the mood game open differently each time. */
  seed?: number;
  /** What to use soon, and which day it is. */
  soon?: Soon;
  today?: string;
  /** The dish on the stove, with its timers. */
  cooking?: Cooking;
  /** What the last answer was about, so "and for 6?" makes sense. */
  about?: About;
}
/** `own` is a timer someone asked for, beside the one that belongs to the step. */
export interface Running { step: number; end: number; minutes: number; own?: boolean }
export interface Cooking { recipeId: string; step: number; servings: number; overrides: Overrides; timers: Running[]; now: number }
type Which = Pick<Running, 'step' | 'end'>;
/** What should happen to the timers. The app does it: nothing in here counts or rings. */
export type TimerChange = { set: number; step: number; own?: true; cue?: Cue } | { add: number; to: Which } | { stop: Which[] };
/** A button that puts another food in the dish being cooked. */
export interface SwapChoice { label: string; recipeId: string; line: string; sub: string }
export interface About { recipeId?: string; ingredientId?: string; topic?: string; step?: number; servings?: number; dishes?: string[]; without?: Without; mood?: Mood }
/** What to leave out, kept so “something else” leaves it out too. An allergy is kept for the whole conversation. */
export interface Without extends Exclusion { allergic?: boolean }
export type Screen = 'Add' | 'Preferences' | 'Kitchen' | 'Recipes' | 'Saved' | 'Ingredient' | 'Shopping' | 'Soon';
export interface Reply {
  text: string;
  dishes?: { id: string; note: string }[];
  /** Follow-up questions to offer as buttons. */
  ask?: string[];
  act?: { kind: 'pantry'; label: string; add?: string[]; remove?: string[] } | { kind: 'open'; label: string; screen: Screen } | { kind: 'cook'; label: string; recipeId: string };
  /** Asked for in so many words, so it happens at once. */
  timer?: TimerChange;
  swaps?: SwapChoice[];
  /** It didn't understand. Nothing heard by accident should be answered with that. */
  lost?: true;
  about: About;
}

export const starters = ['Guess what I’m in the mood for', 'What can I cook?', 'Something under 20 minutes', 'What can I use instead of eggs?', 'How do I add a recipe?'];

const NUMBER: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', deux: '2', trois: '3', quatre: '4', cinq: '5', huit: '8', dix: '10' };
const clean = (t: string) => normalize(t).replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/¾/g, '0.75').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)(?=[a-z°])/g, '$1 ').replace(/[^a-z0-9.'°/ -]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/-/g, ' ')
  .split(' ').map((w) => NUMBER[w] ?? w).filter(Boolean).join(' ');

const FILLER = new Set('a an the of my me i it is in on to do for and or with some any can use have got what how much many instead make cook at de la le les du des un une et ou avec dans pour je que'.split(' '));

/** Ingredients named in a question, longest names first: "peanut butter" isn't also butter. */
function ingredientsIn(q: string, engine: Engine): { foods: Ingredient[]; words: Set<string> } {
  const all = engine.catalog.ingredients;
  const words = q.split(' ');
  const used = words.map(() => false);
  const out: { at: number; i: Ingredient }[] = [];
  for (let n = 4; n >= 1; n -= 1) for (let at = 0; at + n <= words.length; at += 1) {
    const gram = words.slice(at, at + n);
    if (used.slice(at, at + n).some(Boolean) || FILLER.has(gram[0]!) || FILLER.has(gram[n - 1]!) || gram.some((w) => /^\d/.test(w))) continue;
    let found = matchIngredient(all, gram.join(' ')) ?? matchIngredient(all, gram.join(' ').replace(/^[dl]'/, ''));
    if (!found && n === 1 && gram[0]!.length > 4) found = all.find((i) => [i.one, i.many, i.name].some((x) => near(singular(normalize(x)), singular(gram[0]!))));
    if (!found) continue;
    used.fill(true, at, at + n);
    if (!out.some((o) => o.i.id === found.id)) out.push({ at, i: found });
  }
  return { foods: out.sort((a, b) => a.at - b.at).map((o) => o.i), words: new Set(words.filter((_, i) => used[i]).map(singular)) };
}

const PLAIN = new Set('with and the a of in pot one dish recipe soup quick easy creamy fluffy weeknight roast roasted fried red black white crispy crunchy sticky thin warm sheet pan crust without butter style homemade best cheese'.split(' ').map(singular));
const SMALL = new Set(['with', 'and', 'the', 'a', 'of', 'in']);
function recipeIn(q: string, engine: Engine, taken: Set<string>): Recipe | undefined {
  // "What can I cook with pasta and tomatoes" lists food, it doesn't name a dish.
  const browsing = /\b(?:what can|something|anything|ideas?|suggest\w*|que puis je|quoi)\b/.test(q);
  const all = engine.catalog.ingredients;
  const words = q.split(' ').map(singular);
  let best: { r: Recipe; hit: number; share: number } | undefined;
  for (const r of engine.catalog.recipes) {
    const title = clean(r.title).split(' ').map(singular);
    const main = title.filter((w) => !PLAIN.has(w));
    const hit = main.filter((w) => words.some((x) => near(x, w))).length;
    const share = hit / Math.max(1, main.length);
    // A dish's own name is enough by itself: "kofta" or "pancakes", but not "chicken".
    const own = main.some((w) => w.length > 3 && words.some((x) => near(x, w) && !taken.has(x)) && !matchIngredient(all, w));
    // Two words in a row from the title: "fried rice", "lentil soup".
    const phrase = title.some((w, i) => i > 0 && ![title[i - 1]!, w].some((x) => SMALL.has(x)) && words.some((x, j) => j > 0 && near(x, w) && near(words[j - 1]!, title[i - 1]!)));
    const enough = own || phrase || (!browsing && share >= 0.6 && hit >= 2);
    if (enough && (!best || share * hit > best.share * best.hit || (share * hit === best.share * best.hit && r.custom))) best = { r, hit: Math.max(hit, 0.5), share: Math.max(share, 0.3) };
  }
  return best?.r;
}

const DIETS: [RegExp, Diet][] = [[/\bvegan\b|\bvegetalien/, 'vegan'], [/\bvegetarian|\bveggie\b|\bvegetarien|\bmeatless\b|\b(?:no|without|sans)(?: any| de)? (?:meat|viande)\b/, 'vegetarian'], [/\bhalal\b/, 'halal'], [/\bgluten/, 'gluten-free'],
  [/\b(?:dairy|lactose|laitier)/, 'dairy-free'], [/\bnuts?\b(?= free|\b)|\bnoix\b/, 'nut-free'], [/\bshellfish\b|\bcrustace/, 'shellfish-free'], [/\bsesame free\b/, 'sesame-free']];
const dietIn = (q: string): Diet | undefined => DIETS.find(([re]) => re.test(q))?.[1];
const DIET_NAME: Record<Diet, string> = { vegan: 'vegan', vegetarian: 'vegetarian', halal: 'halal', 'gluten-free': 'gluten-free', 'dairy-free': 'dairy-free', 'nut-free': 'nut-free', 'shellfish-free': 'free of shellfish', 'sesame-free': 'sesame-free' };

/** Words that end a list: "without fish please", "no eggs for dinner". */
const ENDS = new Set(`please thanks thank for in on with under that which who i we you it is are was dish dishes recipe recipes meal meals dinner lunch breakfast snack ideas idea food foods tonight today dessert desserts treat treats but if so because can could should what when
  options option free allergy allergies allergie allergies version sauce svp stp plait pour avec dans en qui que mais plat plats recette recettes repas ce soir there here less only at all either instead somehow quick fast tasty max least most then also`.split(/\s+/));
const LINKS = new Set("and or nor et ou ni any no not de du des d la le les l the a an of to au aux my other added sans without cow cows cow's vache".split(' '));
/** "No idea", "no time": not about food. */
const NOT_FOOD = new Set('idea ideas time more thanks thank problem need way bake cook cooking oven stove swap swaps clue one energy help worries reason stress fuss mess meat viande'.split(' '));

interface Refusal { found: Exclusion[]; unknown: string[]; rest: string; allergic: boolean; only: boolean; bare?: boolean }

/** Reads foods from a word on, up to the end of the list. */
function listFrom(words: string[], at: number, all: Ingredient[]): { found: Exclusion[]; unknown: string[]; end: number } {
  const found: Exclusion[] = [];
  const unknown: string[] = [];
  let i = at;
  while (i < words.length) {
    if (LINKS.has(words[i]!)) { i += 1; continue; }
    let took = 0;
    for (let n = Math.min(4, words.length - i); n >= 1 && !took; n -= 1) {
      const gram = words.slice(i, i + n);
      if (LINKS.has(gram[n - 1]!) || (n > 1 && gram.some((w) => w === 'and' || w === 'or' || w === 'et' || w === 'ou')) || (n === 1 && ENDS.has(gram[0]!))) continue;
      const x = exclusionFor(gram.join(' '), all);
      // Hints find "crab" inside "crab and rice" too, so a longer phrase only counts when all of it is one food.
      if (x && !(n > 1 && gram.some((w) => ENDS.has(w)) && !x.ids.length) && !(n > 1 && gram.slice(1).some((w) => !ENDS.has(w) && exclusionFor(w, all)) && exclusionFor(gram[0]!, all) && !x.ids.length)) { found.push(x); took = n; }
    }
    if (took) { i += took; continue; }
    if (ENDS.has(words[i]!) || /^\d/.test(words[i]!)) break;
    unknown.push(words[i]!);
    i += 1;
  }
  return { found, unknown, end: i };
}

/** "Without fish", "no nuts", "egg free", "sans sésame", "I'm allergic to milk". Null when nothing is being refused. */
function refusalIn(q: string, all: Ingredient[]): Refusal | null {
  const text = q.replace(/\b([dl])'(?=[a-z])/g, '$1 ').replace(/\bc(?:oe|e)lia(?:c|que)s?(?: disease| friendly)?\b/, 'gluten allergy');
  if (/\b(?:not|pas) allerg/.test(text)) return null;
  const words = text.split(' ');
  const cut = (from: number, to: number) => [...words.slice(0, from), ...words.slice(to)].join(' ').trim();
  const allergy = /\b(?:allergic to|allergique (?:a|aux?)|intoleran(?:t|te) (?:to|a|aux?)|(?:allergy|allergies|allergie|intolerance) (?:to|a|aux?)|(?:can't|cant|cannot|can not|don't|dont|do not|never) (?:eat|have any|tolerate)|(?:ne |n')(?:mange|peux pas manger|supporte) (?:pas|plus|jamais)?)(?: |$)/.exec(text);
  const lead = allergy ?? /\b(?:(only |just |seulement )?(?:without|sans)|with no|free (?:of|from)|not containing|(?:doesn't|does not|(?:that|which) (?:don't|do not)) (?:contain|have|use)|(?:don't|dont|do not) (?:like|want)|hate|dislike|n'aime pas|avoid(?:ing)?|leave out)(?: |$)/.exec(text);
  if (lead) {
    const from = text.slice(0, lead.index).split(' ').filter(Boolean).length;
    const at = text.slice(0, lead.index + lead[0].length).split(' ').filter(Boolean).length;
    if (/^(?:meat|viande|any meat|de viande)\b/.test(words.slice(at).join(' '))) return null;
    const { found, unknown, end } = listFrom(words, at, all);
    return found.length || unknown.length ? { found, unknown, rest: cut(from, end), allergic: !!allergy, only: !allergy && !!lead[1] } : null;
  }
  // "Egg free", "gluten and dairy free", "a nut allergy".
  const tail = words.findIndex((w, i) => i > 0 && (w === 'free' || /^(?:allerg(?:y|ies|ic)|intoleran(?:t|ce))$/.test(w)) && !(w === 'free' && words[i + 1] === 'range'));
  if (tail > 0) {
    const found: Exclusion[] = [];
    const unknown: string[] = [];
    let i = tail;
    for (;;) {
      const n = [1, 2, 3].find((k) => i - k >= 0 && !LINKS.has(words[i - k]!) && exclusionFor(words.slice(i - k, i).join(' '), all));
      if (!n) { if (!found.length && i > 0 && !LINKS.has(words[i - 1]!)) { unknown.push(words[i - 1]!); i -= 1; } break; }
      found.push(exclusionFor(words.slice(i - n, i).join(' '), all)!);
      i -= n;
      if (!/^(?:and|or|et|ou)$/.test(words[i - 1] ?? '')) break;
      i -= 1;
    }
    const allergic = words[tail] !== 'free';
    if (/^(?:meat|fat|guilt|stress|hands|risk|for|is|ad)$/.test(unknown[0] ?? '')) return null;
    if (found.length || (unknown.length && !allergic)) return { found, unknown, rest: cut(i, tail + 1), allergic, only: false };
  }
  // "No nuts", but not "I have no milk", which means it ran out.
  const no = words.findIndex((w, i) => w === 'no' && !/^(?:have|has|got|had|is|are|there's|with|got)$/.test(words[i - 1] ?? ''));
  if (no >= 0 && !NOT_FOOD.has(words[no + 1] ?? '') && no + 1 < words.length) {
    const { found, unknown, end } = listFrom(words, no + 1, all);
    if (found.length || unknown.length) return { found, unknown, rest: cut(no, end), allergic: false, only: false, bare: true };
  }
  return null;
}

/** "Does it contain nuts", "is there fish in it", "y a-t-il des œufs dans". */
function contentsIn(q: string, all: Ingredient[]): Refusal | null {
  const text = q.replace(/\b([dl])'(?=[a-z])/g, '$1 ');
  const m = /\b(?:contains?|containing|contient|contiennent)(?: |$)|^(?:is|are) there (?:any )?|\by a t il /.exec(text) ?? /^(?:does|do(?! i\b| we\b))\b.*?\b(?:have|has|use)(?: |$)/.exec(text);
  if (!m) return null;
  const words = text.split(' ');
  const verb = /^(?:does|do)\b/.test(m[0]) ? 1 : m[0].trim().split(' ').length;
  const at = text.slice(0, m.index + m[0].length).split(' ').filter(Boolean).length;
  const { found, unknown, end } = listFrom(words, at, all);
  return found.length || unknown.length ? { found, unknown, rest: [...words.slice(0, at - verb), ...words.slice(end)].join(' ').trim(), allergic: false, only: false } : null;
}

const servingsIn = (q: string) => { const m = /\b(?:for|serves?|pour)\s+(\d{1,2})\b(?!\s*(?:min|h|g|ml|°))|\b(\d{1,2})\s+(?:people|persons?|servings?|portions?|guests|personnes)\b/.exec(q); const n = Number(m?.[1] ?? m?.[2]); return n >= 1 && n <= 24 ? n : undefined; };
const minutesMax = (q: string) => {
  const m = /\b(?:under|less than|within|in|max(?:imum)?|at most|only|moins de|en)\s+(\d{1,3})\s*(min|minutes?|mins|h|hours?|heures?)\b|\b(\d{1,3})\s*(min|minutes?|mins)\s+(?:or less|max|dish|meal|recipe)/.exec(q);
  if (m) return Number(m[1] ?? m[3]) * (/^h/.test(m[2] ?? m[4] ?? '') ? 60 : 1);
  return /\b(?:quick|fast|in a hurry|rapide|vite)\b/.test(q) ? 25 : undefined;
};
const minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const names = (list: Ingredient[]) => joinWords(list.map((i) => i.many));

const UNIT: [RegExp, Unit | 'cup' | 'oz' | 'lb' | 'l' | 'kg'][] = [[/^(?:g|grams?|grammes?|gr)$/, 'g'], [/^(?:kg|kilos?|kilograms?)$/, 'kg'], [/^(?:ml|millilit(?:er|re)s?)$/, 'ml'], [/^(?:l|lit(?:er|re)s?)$/, 'l'], [/^(?:cups?|tasses?)$/, 'cup'],
  [/^(?:tbsps?|tablespoons?)$/, 'tbsp'], [/^(?:tsps?|teaspoons?)$/, 'tsp'], [/^(?:oz|ounces?)$/, 'oz'], [/^(?:lbs?|pounds?)$/, 'lb']];
const unitOf = (w = '') => UNIT.find(([re]) => re.test(w))?.[1];
const TO_ML: Record<string, number> = { ml: 1, l: 1000, cup: 240, tbsp: 15, tsp: 5 };
const TO_G: Record<string, number> = { g: 1, kg: 1000, oz: 28.35, lb: 453.6 };
const tidy = (n: number, unit: string) => {
  if (unit === 'g' || unit === 'ml') return `${Math.round(n / (n >= 100 ? 5 : 1)) * (n >= 100 ? 5 : 1)} ${unit}`;
  if (unit === 'kg' || unit === 'l' || unit === 'oz' || unit === 'lb') return `${Math.round(n * 100) / 100} ${unit}`;
  return n < 0.13 ? `less than 1/4 ${unit}` : `${formatQty(n, 'pcs')} ${unit}${unit === 'cup' && n > 1 ? 's' : ''}`;
};

function convert(q: string, foods: Ingredient[]): string | null {
  const heat = /\b(\d{2,3})\s*(?:°\s*)?(?:degrees?\s*)?(c|f|celsius|fahrenheit)\b/.exec(q);
  if (heat) {
    const n = Number(heat[1]);
    return heat[2]![0] === 'c' ? `${n} °C is about ${n >= 120 ? Math.round((n * 9 / 5 + 32) / 25) * 25 : Math.round(n * 9 / 5 + 32)} °F.` : `${n} °F is about ${n >= 250 ? Math.round((n - 32) * 5 / 90) * 10 : Math.round((n - 32) * 5 / 9)} °C.`;
  }
  const words = q.split(' ');
  let from: { n: number; u: string } | undefined;
  const rest: string[] = [];
  words.forEach((w, i) => {
    const u = unitOf(w);
    if (!u) return;
    const n = /^\d+\/\d+$/.test(words[i - 1] ?? '') ? Number(words[i - 1]!.split('/')[0]) / Number(words[i - 1]!.split('/')[1]) : Number(words[i - 1]);
    if (!from && Number.isFinite(n) && words[i - 1] !== undefined) from = { n, u }; else rest.push(u);
  });
  const how = /\b(?:in|to|into|en|make|makes|convert|is)\b/.test(q);
  if (!rest.length) return null;
  from ??= /\b(?:a|an|one|1)\b|\bhow many\b/.test(q) && rest.length >= 2 ? { n: 1, u: rest.pop()! } : undefined;
  if (!from || !how) return null;
  const to = rest[0]!;
  const food = foods[0];
  if (from.u === to) return null;
  if (TO_ML[from.u] && TO_ML[to]) return `${tidy(from.n, from.u)} is ${tidy(from.n * TO_ML[from.u]! / TO_ML[to]!, to)}.`;
  if (TO_G[from.u] && TO_G[to]) return `${tidy(from.n, from.u)} is ${tidy(from.n * TO_G[from.u]! / TO_G[to]!, to)}.`;
  const d = food && density[food.id];
  if (!d) return `That depends on the ingredient, because a cup of flour weighs much less than a cup of sugar. ${food ? `I don’t have a weight for ${food.many}.` : 'Ask me with the ingredient, like “200 g of flour in cups”.'}`;
  const value = TO_G[from.u] ? from.n * TO_G[from.u]! / d / TO_ML[to]! : from.n * TO_ML[from.u]! * d / TO_G[to]!;
  return `${tidy(from.n, from.u)} of ${food.many} is about ${tidy(value, to)}. Spoons and cups vary, so weigh it if it matters.`;
}

/** Help with the app. First match wins, so the specific ones come first. */
const HELP: [RegExp, string, Reply['act']?][] = [
  [/\bshopping list\b|\bgrocery list\b|\bliste (?:de|des) courses\b/, 'Type what you need at the top of the list, or open a dish and tap “Add missing items to list”. The list adds up what several dishes need. You can share it, tick things off, and put them in your kitchen when you’re home.', { kind: 'open', label: 'Open the list', screen: 'Shopping' }],
  [/\b(?:instagram|insta|reel)\b/, 'Paste the Instagram link under “Add a recipe”. Instagram doesn’t give captions to other apps, so take a screenshot of the caption and add it there. I join two overlapping screenshots into one recipe, and the link is kept.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\btik ?tok\b/, 'Paste the TikTok link under “Add a recipe”. The app reads the caption, and the words on the cover picture if the caption isn’t enough. For steps shown only in the video, save the video and add it from your library.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\bpinterest|\bpins?\b/, 'Paste the pin under “Add a recipe”. Pinterest only gives a title and a small picture, so a screenshot of the pin works better. If the pin leads to a recipe website, paste that link: the whole recipe comes in.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\b(?:add|create|new|make|custom|own)\b.*\bingredients?\b|\bicons?\b|\bemoji\b/, 'In Kitchen, tap “Add your own ingredient”. Give it a name, then pick a drawing, a jar color, an emoji or a photo as its icon.', { kind: 'open', label: 'Add an ingredient', screen: 'Ingredient' }],
  [/\b(?:add|import|upload|save|scan|enter|ajouter)\b.*\b(?:recipes?|recettes?|photos?|pictures?|screenshots?|videos?|links?|website)\b|\bscan(?:ner)?\b|\bscreenshot/, 'Open “Add a recipe”. You can use photos, screenshots, a video with words on screen, a link, or paste the text. Everything is read on this device, and you check it before saving.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\bdark\b|\blight (?:mode|theme)\b|\btheme\b|\bmode sombre\b/, 'Preferences has “Same as phone”, “Light” and “Dark”.', { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }],
  [/\b(?:delete|remove|edit|change)\b.*\b(?:recipe|dish)\b/, 'Open a recipe you added, then tap Edit or Delete under its name. The built-in dishes can’t be changed.', { kind: 'open', label: 'Open Recipes', screen: 'Recipes' }],
  [/\b(?:allerg\w*|avoid|diet|preferences?|regime)\b/, 'Set your diet and what you avoid in Preferences. Dishes that don’t fit are hidden or get a swap. Always read labels if you have an allergy: the app can’t see what’s in a packet.', { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }],
  [/\bremind\w*\b|\bwhen (?:do|should) i (?:stir|turn|flip)\b/, 'While a timer runs, the app tells you when to stir or turn. You can switch that off in Preferences, under “Turn and stir reminders”.', { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }],
  [/\bhands[ -]?free\b|\bread (?:it |the steps? |steps? )?(?:aloud|out loud)\b|\bvoice\b|\bmicrophone\b/, 'Start cooking a dish and tap the speaker at the top. It reads each step aloud. On Android 13 and newer you can also turn on voice commands and say “next”, “repeat”, “back”, “set a timer for 5 minutes” or “I have no cream”. What it hears stays on the phone.'],
  [/\block ?screen\b|\bcountdown\b|\becran (?:de )?verrouill\w*/, 'While a timer runs, Android shows it on the lock screen with a countdown. It goes away when the timer ends or you cancel it. You can switch it off in the phone’s notification settings for Muss Kuba, under “Timers on the lock screen”.'],
  [/\btimers?\b|\balarm\b/, 'Open a dish and tap “Start cooking”. Steps with a time show a timer button, and several timers can run at once. While you cook you can also ask me: “set a timer for 10 minutes”, “how long is left?” or “stop the timer”.'],
  [/\b(?:favou?rites?|saved?|heart)\b/, 'Tap the heart on a dish to save it. Saved dishes are in the Saved tab.', { kind: 'open', label: 'Open Saved', screen: 'Saved' }],
  [/\b(?:offline|internet|wifi|privacy|private|data|account|subscription|abonnement)\b/, 'I work offline, with no account and no subscription. What you type stays on this device, and I forget the conversation when the app closes.'],
  [/\b(?:who|what) are you\b|\bare you (?:an? )?(?:ai|robot|human|bot|chatgpt)\b|\bwhat can you do\b|\bhelp\b|\baide\b/, 'I’m Muss Kuba’s built-in helper. I follow rules and look things up in the recipes on this device, so I’m quick and work offline, but I’m not an AI that can chat about anything. I can suggest dishes, find swaps, scale amounts, set timers, convert units, read out steps and explain the app.'],
];

/** Boiling times: large eggs from the fridge, lowered into boiling water (natashaskitchen.com/how-to-cook-perfect-hard-boiled-eggs). The rest are the app's own recipes. */
const EGG: [RegExp, string][] = [
  [/\b(?:boil\w*|soft|hard|medium|runny|jammy|dure?s?|coque|mollets?)\b/, 'Lower large eggs from the fridge into boiling water, then count:\n• Soft, with a runny yolk: 6 minutes\n• Medium, just set: 8 minutes\n• Hard, firm all through: 10 to 12 minutes\nCool them in cold water. Smaller eggs need about a minute less. Eggs are safest when the yolk is firm.'],
  [/\b(?:scrambl\w*|brouille\w*|omelet\w*)\b/, 'Scrambled eggs take about 2 minutes over medium-low heat. Keep them moving, and stop when they are just set.'],
  [/\b(?:fry|fried|frying|(?:sur le|au) plat)\b/, 'Fried eggs take about 4 minutes in a little oil over medium heat, until the whites are set. Cover the pan for a firmer yolk.'],
  [/\b(?:poach\w*|poches?)\b/, 'Eggs poached in a simmering sauce, as in Shakshuka, take about 6 minutes with the pan covered: whites set, yolks still soft.'],
];
const EGG_ASK = ['Boiled eggs', 'Scrambled eggs', 'Fried eggs', 'Poached eggs'];

const SAFE: [RegExp, string][] = [
  [/\b(?:chicken|poultry|turkey|poulet|dinde)\b/, 'Cook chicken and turkey until the thickest part reaches 74 °C (165 °F), with no pink meat and clear juices.'],
  [/\b(?:beef|mince|minced|burger|kofta|lamb|boeuf|agneau)\b/, 'Cook minced meat until the middle reaches 71 °C (160 °F), with no pink left. Whole cuts of beef and lamb are considered safe from 63 °C (145 °F) after a 3 minute rest.'],
  [/\b(?:fish|salmon|tuna|poisson|saumon)\b/, 'Fish is done at 63 °C (145 °F), when it turns opaque and flakes easily.'],
  [/\b(?:shrimps?|prawns?|crevettes?)\b/, 'Shrimp are done when they are pink, opaque and curled.'],
  [/\b(?:eggs?|oeufs?)\b/, 'Eggs are safest when both the yolk and the white are firm. Dishes with egg should reach 71 °C (160 °F).'],
  [/\b(?:leftovers?|reheat|restes)\b/, 'Put leftovers in the fridge within 2 hours, eat them within 3 to 4 days, and reheat them to 74 °C (165 °F).'],
];

const CHECKED = 'I check the ingredients in the recipe, not what’s inside a packet, so read labels too.';

/** Answers a question. An allergy mentioned earlier in the conversation still counts. */
export function answer(question: string, ctx: Context): Reply {
  const arabic = /\p{Script=Arabic}/u.test(question);
  const english = arabic ? fromArabic(question, ctx.engine.catalog.ingredients) : question;
  const reply = atTheStove(question, english ?? '', ctx) ?? (english === null ? lost(ctx.about ?? {}) : respond(english, ctx));
  const { without } = ctx.about ?? {};
  return without?.allergic && !reply.about.without ? { ...reply, about: { ...reply.about, without } } : reply;
}

const lost = (about: About): Reply => ({ text: 'I didn’t get that. I only know about cooking, your recipes and this app. Try one of these, or say it another way.', ask: starters, lost: true, about });

/** "4 minutes", "4 min 10 s", "1 h 30 min". */
export function span(n: number): string {
  const t = Math.max(0, Math.round(n * 60));
  const [h, m, s] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
  if (!h && !s) return minutes(m);
  return [h ? `${h} h` : '', m ? `${m} min` : '', s ? `${s} s` : ''].filter(Boolean).join(' ');
}
const LONGEST = 12 * 60;
const MOST_TIMERS = 8;
const WAITING = /\bmean ?while\b|\bin the mean ?time\b|\bwhat(?: can| should| do)? (?:i|we) (?:prepare|do|get ready)\b.*\b(?:now|while)\b|\bwhile (?:i wait|(?:it|this|that) (?:cooks?|simmers?|bakes?|boils?|rests?|is))\b|\ben attendant\b|\bpendant (?:ce temps|que (?:ca|cela) )/;

/** Timers, and what to do while one runs. Null when the question is about something else. */
function atTheStove(question: string, english: string, ctx: Context): Reply | null {
  const last = ctx.about ?? {};
  const about: About = { ...last };
  if (about.topic === 'timer') delete about.topic;
  const bare = last.topic === 'timer' ? onlyDuration(question) : null;
  const ask: TimerAsk | null = timerAsk(question) ?? (bare === null ? null : { do: 'set', minutes: bare, named: false });
  const waiting = !ask && WAITING.test(clean(english)) && !/\bcook (?:with|for)\b/.test(english);
  if (!ask && !waiting) return null;
  const { engine, prefs, cooking } = ctx;
  const recipe = engine.recipe(cooking?.recipeId ?? '');
  if (!cooking || !recipe) {
    // "Stop" and "5 more minutes" may be about anything when nothing is on the stove.
    if (ask && !ask.named) return null;
    return { text: waiting ? 'Start cooking a dish first. Then I can tell you what to have ready for the next steps.' : 'Timers run while you cook a dish. Open one, tap “Start cooking”, then ask me again.', ask: ['What can I cook?'], about };
  }
  const steps = engine.steps(engine.resolve(recipe, ctx.pantry, prefs, { servings: cooking.servings, overrides: cooking.overrides }), prefs.steak);
  const here = Math.min(Math.max(cooking.step, 0), steps.length - 1);
  const { timers, now } = cooking;
  const left = (t: Running) => span((t.end - now) / 60_000);
  const name = (t: Running) => (t.own ? `Your ${span(t.minutes).replace(/minutes$/, 'minute')} timer` : `Step ${t.step + 1}`);

  if (!ask) {
    const m = meanwhile(steps, here);
    if (!m) return { text: 'Nothing to prepare right now. Stay with this step.', ...(timers.length ? { ask: ['How long is left?'] } : {}), about };
    const list = m.uses.map((u) => {
      const i = engine.ingredient(u.id);
      return `• ${u.known && u.qty && !u.share ? `${formatAmount(u)} ${u.unit === 'can' ? i.many.replace(/^canned /, '') : isOne(u) ? i.one : i.many}` : i.many}`;
    }).join('\n');
    return { text: `${m.start ? `You can start step ${m.step + 1} now.` : `Have ready for step ${m.step + 1}:`}${list ? `\n${list}` : ''}`, ...(timers.length ? { ask: ['How long is left?'] } : {}), about };
  }

  const mine = (i: number) => timers.find((t) => !t.own && t.step === i);
  const none: Reply = { text: 'No timer is running.', ask: [steps[here]!.minutes ? 'Start the timer' : 'Set a timer for 10 minutes'], about };

  if (ask.do === 'set') {
    const at = ask.step !== undefined && ask.step < steps.length ? ask.step : here;
    const step = steps[at]!;
    const running = mine(at);
    if (ask.minutes === null && step.minutes && running && running.end > now) return { text: `The timer for step ${at + 1} is already running. ${left(running)} left.`, about };
    const n = ask.minutes ?? step.minutes;
    if (!n) return { text: 'For how long?', ask: ['5 minutes', '10 minutes', '15 minutes'], about: { ...about, topic: 'timer' } };
    if (n * 60 < 10 || n > LONGEST) return { text: 'I can set a timer from 10 seconds to 12 hours.', about: { ...about, topic: 'timer' } };
    if (timers.length >= MOST_TIMERS) return { text: 'That’s a lot of timers already. Stop one first.', ask: ['How long is left?', 'Stop all timers'], about };
    // Exactly what the step says is the step's own timer, with its reminders to stir or turn.
    if (n === step.minutes && !(running && running.end > now)) return { text: `Timer set for ${span(n)}, for step ${at + 1}.`, timer: { set: n, step: at, ...(step.cue && prefs.reminders !== false ? { cue: step.cue } : {}) }, ask: ['What can I do meanwhile?'], about };
    return { text: `Timer set for ${span(n)}.`, timer: { set: n, step: at, own: true }, ask: ['What can I do meanwhile?'], about };
  }
  if (!timers.length) return none;
  if (ask.do === 'left') {
    const list = ask.step === undefined ? timers : timers.filter((t) => t.step === ask.step);
    return { text: (list.length ? list : timers).map((t) => `${name(t)}: ${t.end > now ? `${left(t)} left` : 'time’s up'}`).join('\n'), about };
  }
  const rang = timers.filter((t) => t.end <= now);
  const length = ask.do === 'add' ? ask.of : ask.minutes ?? undefined;
  const meant = ask.all ? timers
    : ask.step !== undefined ? timers.filter((t) => t.step === ask.step && !t.own)
    : length !== undefined ? timers.filter((t) => t.minutes === length).sort((a, b) => Number(!!b.own) - Number(!!a.own) || a.end - b.end).slice(0, 1)
    : rang.length ? (ask.do === 'stop' ? rang : rang.slice(-1)) : timers.length === 1 ? timers : [];
  const which = (t: Which): Which => ({ step: t.step, end: t.end });
  if (!meant.length) {
    const call = (t: Running) => (t.own ? `the ${t.minutes % 1 ? `${Math.round(t.minutes * 60)} second` : `${t.minutes} minute`} timer` : ask.do === 'add' ? `step ${t.step + 1}` : `the step ${t.step + 1} timer`);
    return { text: 'Which timer?', ask: [...new Set(timers.map((t) => (ask.do === 'add' ? `Add ${span(ask.minutes!)} to ${call(t)}` : `Stop ${call(t)}`))), ...(ask.do === 'stop' ? ['Stop all timers'] : [])], about };
  }
  if (ask.do === 'stop') return { text: meant.length > 1 ? 'The timers are stopped.' : 'The timer is stopped.', timer: { stop: meant.map(which) }, about };
  const t = meant[0]!;
  const total = (Math.max(t.end, now) - now) / 60_000 + ask.minutes!;
  if (total > LONGEST || ask.minutes! <= 0) return { text: 'I can set a timer from 10 seconds to 12 hours.', about };
  return { text: `${span(ask.minutes!)} added. ${span(total)} left.`, timer: { add: ask.minutes!, to: which(t) }, about };
}

/** Said instead of guessing. */
const cannotCheck = (unknown: string[], found: Exclusion[], last: About): Reply => ({
  text: `I can’t check for “${unknown.join(' ')}”, so I won’t guess which dishes are safe. I can check for the ingredients in this app, and for fish, shellfish, nuts, dairy, eggs, gluten, soy and sesame.`,
  ...(found.length ? { ask: [`Something without ${mergeExclusions(found).label}`] } : {}), about: last,
});

function respond(question: string, ctx: Context): Reply {
  const { engine } = ctx;
  const q = clean(question);
  const last = ctx.about ?? {};
  const everything = engine.catalog.ingredients;
  const contents = contentsIn(q, everything);
  const refused = contents ? null : refusalIn(q, everything);
  // "No milk" with a dish on screen means it ran out, and any swap for milk will do.
  const ranOut = refused?.bare && refused.rest === '' && refused.found.every((x) => x.because) && !refused.unknown.length && (ctx.recipeId || (last.recipeId && last.topic !== 'dishes'));
  const refusal = ranOut ? null : refused;
  // Dish names are looked up without the refused food: "something without fish" isn't about Fish tacos.
  const { foods, words: foodWords } = ingredientsIn((contents ?? refusal)?.rest ?? q, engine);
  const named = recipeIn((contents ?? refusal)?.rest ?? q, engine, foodWords);
  const wanted = refusal?.found.length ? { ...mergeExclusions(refusal.only ? refusal.found.map((x) => ({ label: x.because?.[0] ?? x.label, traits: x.ids.length ? [] : x.traits, ids: x.ids })) : refusal.found), ...(refusal.allergic ? { allergic: true } : {}) } as Without : undefined;
  const goingOn = last.without && (last.without.allergic || /\b(?:something else|another|other|more|autre|under|less|quick)\b/.test(q)) ? last.without : undefined;
  const without: Without | undefined = wanted && last.without?.allergic ? { ...mergeExclusions([last.without, wanted]), allergic: true } : wanted ?? goingOn;
  const prefs = without && !contents ? withExclusion(ctx.prefs, without) : ctx.prefs;
  const pointing = /\b(?:it|this|that|them|ca|cette|ce)\b/.test(q);
  const here = engine.recipe(ctx.recipeId ?? '');
  const recipe = named ?? (/\b(?:it|this|that|same|dish|recipe|step|steps|next|for \d+)\b/.test(q) || !foods.length ? engine.recipe(last.recipeId ?? '') ?? here : here ?? engine.recipe(last.recipeId ?? ''));
  const people = servingsIn(q);
  const servings = people ?? (recipe && recipe.id === last.recipeId ? last.servings : undefined) ?? (recipe && recipe.id === ctx.recipeId ? ctx.servings : undefined) ?? prefs.servings;
  const { cooking } = ctx;
  // The dish on the stove is cooked with the swaps that were chosen for it.
  const dish = (r: Recipe, n = servings): ResolvedRecipe => engine.resolve(r, ctx.pantry, prefs, { servings: n, ...(r.id === cooking?.recipeId ? { overrides: cooking.overrides } : {}) });
  const about = (more: About = {}): About => ({ ...(recipe ? { recipeId: recipe.id, servings } : {}), ...more });
  const has = (re: RegExp) => re.test(q);
  const say = (a: Amount) => {
    const i = engine.ingredient(a.id);
    return `${formatAmount(a)} ${a.unit === 'can' ? i.many.replace(/^canned /, '') : isOne(a) ? i.one : i.many}`.trim();
  };
  /** A swap can bring in something the dish already has, such as sugar for honey. Shown once. */
  const together = (list: Amount[]) => list.reduce<Amount[]>((out, a) => {
    const at = out.findIndex((x) => x.id === a.id);
    const sum = at < 0 ? null : addAmounts(a.id, out[at]!, a);
    return sum ? out.map((x, i) => (i === at ? { id: a.id, qty: sum.qty, unit: sum.unit } : x)) : [...out, a];
  }, []);
  /** What had to go because this person can't eat it. Said before anything else about the dish. */
  const replaced = (r: ResolvedRecipe) => r.lines.filter((l) => l.sub && l.amounts.length && (l.reason === 'diet' || l.line.role === 'core')).map((l) => `${joinWords(l.amounts.map((a) => engine.ingredient(a.id).many))} instead of ${engine.ingredient(l.line.id).many}`);
  const swapped = (r: ResolvedRecipe) => r.swaps.filter((l) => l.line.role !== 'optional').map((l) => `${joinWords(l.amounts.map((a) => engine.ingredient(a.id).many))} instead of ${engine.ingredient(l.line.id).many}`);

  const refuse = (d: ResolvedRecipe): Reply => ({ text: `${d.recipe.title}: ${(whyBlocked(d, (id) => engine.ingredient(id).many) ?? 'Doesn’t fit your preferences.').replace(/^C/, 'c')} There’s no swap that works.`, ask: ['What can I cook?'], about: { recipeId: d.recipe.id } });
  type Option = Substitution & { home: boolean };
  function swapReply(food: Ingredient, line: ResolvedLine | undefined, r: Recipe | undefined, n: number, tell: About, doubt = '', list?: Option[]): Reply {
    const options = list ?? line!.options.map((o) => ({ ...o.sub, home: o.inKitchen }));
    const where = line ? ` in ${r!.title}` : '';
    const shown = options.filter((o, i) => options.findIndex((x) => x.use.map((p) => p.id).join() === o.use.map((p) => p.id).join()) === i).slice(0, 3);
    return { text: `Instead of ${food.many}${where}:\n${shown.map((o) => {
      const what = cap(joinWords(o.use.map((p) => engine.ingredient(p.id).many)));
      const amount = line ? `${joinWords(o.use.map((p) => `${formatAmount({ qty: line.line.qty * (n / r!.servings) * p.ratio, unit: p.unit ?? line.line.unit, exact: isBaking(r!) })} ${engine.ingredient(p.id).many}`))}. ` : '';
      return `• ${what}${o.home ? ' (you have it)' : ''}. ${amount}${plainFractions(o.note)}`;
    }).join('\n')}${line ? '' : '\nWhich one works depends on the dish. Tell me what you’re making for exact amounts.'}${doubt ? `\n${doubt.trim()}` : ''}`,
    ...(line && r!.id === cooking?.recipeId ? { swaps: shown.map((o) => ({ label: `Use ${joinWords(o.use.map((p) => engine.ingredient(p.id).many))}`, recipeId: r!.id, line: line.line.id, sub: o.id })) } : {}), about: tell };
  }

  /** The mood game: a few yes-or-no questions, then a dish. Anything else that is typed simply ends it. */
  function guessMood(): Reply | null {
    const start = has(/\bakinator\b|\b(?:guess|read|match|devine\w*)\b.*\b(?:mood|craving|feel\w*|want|eat|dish|meal|humeur|envie)\b|\b(?:my|the|a) mood\b(?! for\b)|\bhumeur\b|\bdon'?t know what (?:to (?:eat|cook|make)|i (?:want|feel like))\b/) && !foods.length && !named
      || (!!last.mood && has(/^(?:start again|again|restart|play again|recommence)\b/));
    if (!start && !last.mood) return null;
    let mood: Mood = start ? { said: {}, not: [], seed: ctx.seed ?? 0 } : last.mood!;
    if (!start) {
      const v = moodAnswer(q) ?? (mood.guess && has(/\b(?:something else|another|other|next|not that)\b/) ? -1 : undefined);
      if (v === undefined) return null;
      if (mood.guess && v > 0) return { text: `${engine.recipe(mood.guess)!.title} it is. Enjoy!`, act: { kind: 'cook', label: 'Open the recipe', recipeId: mood.guess }, about: { recipeId: mood.guess, servings: prefs.servings, topic: 'dish' } };
      if (mood.guess) mood = { ...mood, not: [...mood.not, mood.guess], guess: undefined };
      else if (mood.ask) mood = { ...mood, said: { ...mood.said, [mood.ask]: v }, ask: undefined };
    }
    // The same rules as everywhere: nothing this person can't eat, and nothing nobody could check.
    const p = last.without ? withExclusion(ctx.prefs, last.without) : ctx.prefs;
    const known = engine.catalog.recipes.filter((r) => !p.maxMinutes || r.minutes <= p.maxMinutes).map((r) => engine.resolve(r, ctx.pantry, p, { servings: p.servings })).filter((r) => !r.blocked && !engine.unsure(r, p).length);
    const list: Candidate[] = known.map((r) => ({ id: r.recipe.id, missing: r.missing.length, feels: feelsOf(r.recipe, r.lines.some((l) => l.line.role !== 'optional' && l.amounts.some((a) => a.id !== 'stock' && engine.ingredient(a.id).traits.some((t) => t === 'meat' || t === 'fish' || t === 'shellfish')))) }));
    const keep = last.without ? { without: last.without } : {};
    if (!list.length) return { text: 'No dish fits your preferences right now, so there’s nothing to guess.', act: { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }, about: keep };
    // After a wrong guess it guesses again instead of asking more.
    const ask = mood.not.length ? undefined : nextQuestion(list, mood);
    const n = Object.keys(mood.said).length + 1;
    if (ask) return { text: `${n === 1 ? 'Answer a few questions and I’ll guess a dish.\n\n' : ''}${questionFor(ask)}`, ask: MOOD_ASK, about: { topic: 'mood', mood: { ...mood, ask }, ...keep } };
    const ranked = rank(list, mood);
    const note = (id: string) => { const r = known.find((x) => x.recipe.id === id)!; return `${minutes(r.recipe.minutes)}, ${r.missing.length ? `missing ${joinWords(r.missing.slice(0, 3).map((l) => engine.ingredient((l.amounts[0] ?? l.line).id).many))}${r.missing.length > 3 ? ` and ${r.missing.length - 3} more` : ''}` : 'you have everything'}`; };
    if (!ranked.length || mood.not.length >= 3) return { text: ranked.length ? 'You’re hard to read today. One of these, maybe?' : 'That was every dish I know.', dishes: ranked.slice(0, 3).map((x) => ({ id: x.id, note: note(x.id) })), ask: ['Start again', 'What can I cook?'], about: { topic: 'mood', mood: { said: {}, not: [], seed: mood.seed + 1 }, ...keep } };
    const best = ranked[0]!.id;
    const why = because(mood, list.find((c) => c.id === best)!.feels);
    return { text: `${mood.not.length ? 'Then I’m guessing' : 'I’m guessing'} ${engine.recipe(best)!.title}.${why ? ` ${why}` : ''} Is that it?`, dishes: [{ id: best, note: note(best) }], ask: ['Yes, that’s it', 'Not that one', 'Start again'], about: { topic: 'mood', mood: { ...mood, guess: best }, recipeId: best, servings: prefs.servings, ...keep } };
  }

  if (!q) return { text: 'Ask me about a dish, a swap or the app.', ask: starters, about: last };
  if (has(/^(?:hi|hello|hey|salam|salut|bonjour|good (?:morning|evening|afternoon))(?: \w+)?$/)) return { text: 'Hello! What are we cooking?', ask: starters, about: last };
  if (has(/^(?:thanks?|thank you|merci|shukran|great|perfect|ok|okay|cool|nice)\b.{0,12}$/)) return { text: 'You’re welcome. Enjoy your meal!', about: last };

  const moody = guessMood();
  if (moody) return moody;

  // Health questions that a rule must not answer.
  if (has(/\b(?:pregnant|pregnancy|enceinte|diabet\w*|baby|infant|bebe|medication|medicine|poison\w*)\b/) || (has(/\b(?:safe|ok|okay|still good|eat|bad|expired?|off)\b/) && has(/\b(?:smells?|mou?ld\w*|expired?|expiry|past (?:its|the)|out of date|left out|days? old|weeks? old|perime)\b/)))
    return { text: 'I can’t judge that safely. If food smells odd, has mold, or sat out for more than 2 hours, throw it away. For health questions, ask a doctor or pharmacist.', about: last };

  if (contents || (refusal && has(/^(?:is|are|does|do|can|est|sont)\b/) && !has(/^can (?:i|you|we)\b/) && (named || foods.length || ((ctx.recipeId || last.recipeId) && pointing)))) {
    const { found, unknown } = (contents ?? refusal)!;
    const subjectFoods = !named && foods.length ? foods : null;
    const r = named ?? recipe;
    if (unknown.length) return cannotCheck(unknown, found, last);
    if (contents && (has(/^(?:which|what|quels?|quelles?)\b/) || !(subjectFoods || r))) {
      // "Which dishes contain nuts": names them, and never lists the ones without.
      const x = mergeExclusions(found);
      const test = { ...ctx.prefs, diets: [], avoid: x.because && x.traits.length ? [] : x.ids, avoidGroups: x.traits };
      const inIt = everything.filter((i) => !engine.allowed(i.id, test));
      const some = (list: string[], n: number) => (list.length > n ? `${list.slice(0, n).join(', ')} and ${list.length - n} more` : joinWords(list));
      const has_ = engine.catalog.recipes.filter((d) => d.lines.some((l) => l.role !== 'optional' && !engine.allowed(l.id, test)));
      return { text: `${inIt.length ? `${cap(some(inIt.map((i) => i.many), 6))} ${inIt.length > 1 || plural(inIt[0]!) ? 'contain' : 'contains'} ${x.label}.` : `No ingredient in the app contains ${x.label}.`}${has_.length ? `\nDishes with ${x.label} as written: ${some(has_.map((d) => d.title), 5)}.` : ''}`, ask: [`Something without ${x.label}`], about: last };
    }
    if (subjectFoods || r) {
      const x = mergeExclusions(found);
      const test = { ...ctx.prefs, diets: [], avoid: x.because && x.traits.length ? [] : x.ids, avoidGroups: x.traits };
      const list = subjectFoods ?? r!.lines.map((l) => engine.ingredient(l.id));
      const bad = list.filter((i) => !engine.allowed(i.id, test));
      const unsure = list.filter((i) => !bad.includes(i) && !(x.traits.length ? vouched(i, x.traits) : !i.custom));
      const subject = subjectFoods ? names(subjectFoods) : r!.title;
      const many = !!subjectFoods && (subjectFoods.length > 1 || plural(subjectFoods[0]!));
      const tell = { ...(subjectFoods ? { ingredientId: subjectFoods[0]!.id } : { recipeId: r!.id, servings }) };
      const free = `${x.traits.length ? joinWords(x.traits.map((t) => (t === 'nuts' ? 'nut' : t))) : x.label}-free`;
      const why = subjectFoods ? '' : names(bad);
      if (bad.length) return { text: contents ? `Yes, ${subject} ${many ? 'contain' : 'contains'} ${x.label}${why && why !== x.label ? `: ${why}` : ''}.` : `No, ${subject} ${many ? 'are' : 'is'} not ${free}${why ? `, because of ${why}` : ''}.`, ask: bad.slice(0, 2).map((i) => `What can I use instead of ${i.many}?`), about: tell };
      if (unsure.length) return { text: `I can’t check ${names(unsure)} for ${x.label}. Read the label first.${list.length > unsure.length ? ` I found no ${x.label} in the other ingredients.` : ''}`, about: tell };
      return { text: contents ? `No, I found no ${x.label} in ${subjectFoods ? subject : `the ingredients of ${subject}`}. Packaged foods vary, so check labels if you have an allergy.` : `Yes, ${subject} ${many ? 'are' : 'is'} ${free}. Packaged foods vary, so check labels if you have an allergy.`, about: tell };
    }
  }
  if (refusal?.unknown.length) return cannotCheck(refusal.unknown, refusal.found, last);

  if (wanted && refusal) {
    // About one dish: "pancakes without eggs", or "no milk" with a dish on screen.
    const target = named ?? (refusal.rest === '' || pointing ? here ?? (last.topic !== 'dishes' ? engine.recipe(last.recipeId ?? '') : undefined) : undefined);
    if (target) {
      const n = people ?? (target.id === ctx.recipeId ? ctx.servings : undefined) ?? prefs.servings;
      const d = dish(target, n);
      const tell: About = { recipeId: target.id, servings: n, topic: 'swap', without: wanted };
      const mine = withExclusion({ ...ctx.prefs, diets: [], avoid: [], avoidGroups: [] }, wanted);
      const bad = d.lines.filter((l) => !engine.allowed(l.line.id, mine));
      const unsure = target.lines.map((l) => engine.ingredient(l.id)).filter((i) => !(wanted.traits.length ? vouched(i, wanted.traits) : !i.custom) && engine.allowed(i.id, mine));
      const doubt = unsure.length ? ` I can’t check ${names(unsure)}, so read the label first.` : '';
      if (!bad.length) return { text: `${doubt ? `Nothing else in ${target.title} has ${wanted.label}, but` : `${target.title} has no ${wanted.label.replace(/ and (?=[^,]*$)/, ' or ')} in its ingredients.`}${doubt || ` ${CHECKED}`}`, ask: ['Show me the steps'], about: tell };
      if (d.blocked) return { text: `${target.title}: ${whyBlocked(d, (id) => engine.ingredient(id).many)?.replace(', which you don’t eat', '')} There’s no swap for ${bad.length > 1 ? 'that' : 'it'}.${doubt}`, ask: [`Something without ${wanted.label}`], about: tell };
      if (bad.length === 1 && bad[0]!.options.length) return swapReply(engine.ingredient(bad[0]!.line.id), bad[0], target, n, tell, doubt);
      return { text: `${target.title} without ${wanted.label}:\n${bad.map((l) => `• ${cap(engine.ingredient(l.line.id).many)}: ${l.amounts.length ? `use ${joinWords(l.amounts.map(say))}` : 'leave out'}`).join('\n')}${doubt ? `\n${doubt.trim()}` : ''}`, about: tell };
    }
  }

  if (!wanted && has(/\ballerg\w*/)) return { text: 'Set what you can’t eat in Preferences, and dishes with it are hidden or get a swap. Always read labels too: I can’t see what’s in a packet.', act: { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }, about: last };
  if (!named && has(/\b(?:pork|bacon|ham|lard|porc|jambon|wine|beer|alcohol|vin|biere)\b/) && !foods.length) return { text: 'Muss Kuba’s own recipes have no pork or alcohol, so I can’t help with that one.', ask: ['What can I cook?'], about: last };

  const converted = has(/\b(?:swap|instead|substitute|replace)\b/) ? null : convert(q, foods);
  if (converted) return { text: converted, about: { ...last, ...(foods[0] ? { ingredientId: foods[0].id } : {}), topic: 'convert' } };

  // Never read out a dish that has something in it this person can't eat.
  const stopped = recipe ? dish(recipe) : undefined;
  if (stopped?.blocked && !contents && (named || pointing || has(/\b(?:next|steps?|repeat|again)\b/)) && has(/\b(?:how|make|cook|prepare|steps?|next|repeat|again|method|amounts?|ingredients?|need|much|many)\b/) && !(foods.length && !named)) return refuse(stopped);

  // Steps, read out while cooking.
  const nth = /\b(?:step|etape)\s+(\d{1,2})\b/.exec(q);
  const next = has(/\b(?:next|suivante?|after that|then what)\b/);
  const again = has(/\b(?:repeat|again|current step|previous|last step|repete)\b/);
  if (recipe && (nth || next || again || has(/\b(?:steps|method|instructions?|how (?:do|to|can) (?:i |you |we )?(?:make|cook|prepare)|walk me|etapes|comment (?:faire|preparer|cuisiner))\b/)) && (named || nth || next || again || pointing || !has(/\b(?:how|comment)\b/)) && !(foods.length && !named && !nth && !next && !again && has(/\bhow\b/) && !has(/\b(?:it|this)\b/))) {
    const steps = engine.steps(dish(recipe), prefs.steak);
    const from = last.recipeId === recipe.id && last.step !== undefined ? last.step : recipe.id === ctx.recipeId && ctx.step !== undefined ? ctx.step : -1;
    if (nth || next || again) {
      const at = nth ? Number(nth[1]) - 1 : next ? from + 1 : has(/\bprevious\b/) ? from - 1 : has(/\blast step\b/) ? steps.length - 1 : Math.max(from, 0);
      const st = steps[at];
      if (!st) return { text: at >= steps.length ? `${recipe.title} has ${steps.length} steps, so that was the last one. Enjoy!` : 'That’s before the first step.', about: about({ step: from }) };
      return { text: `Step ${at + 1} of ${steps.length}. ${st.text}${st.minutes ? ` (${minutes(st.minutes)}${st.cue ? `. ${cueText(st.cue)}` : ''})` : ''}${st.notes.length ? `\n${st.notes.join('\n')}` : ''}`, ask: at + 1 < steps.length ? ['Next step'] : [], about: about({ step: at, topic: 'steps' }) };
    }
    return { text: `${recipe.title}, ${minutes(recipe.minutes)}:\n${steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')}`, act: { kind: 'cook', label: 'Start cooking', recipeId: recipe.id }, ask: ['What am I missing?'], about: about({ topic: 'steps', step: -1 }) };
  }

  // Swaps: "instead of eggs", "I don't have milk", "sans beurre".
  const swap = (!wanted || has(/\b(?:instead|substitut\w*|replac\w*|swaps?|alternatives?|remplace\w*|a la place)\b/)) && has(/\b(?:instead|substitut\w*|replac\w*|swaps?|alternatives?|remplace\w*|a la place)\b|\b(?:no|out of|without|don'?t have|dont have|haven'?t got|ran out of|run out of|missing|sans|pas de|plus de)\b|\b(?:pas|plus) d'/) || (last.topic === 'swap' && has(/^(?:and|what about|how about|et)\b/));
  const gone = /\b(?:i have no|i've no|(?:don't|dont|do not) have(?: any)?|haven't got(?: any)?|(?:ran|run|am|i'm|we're) out of|there(?:'s| is) no|(?:n'ai|n'avons|y a) (?:pas|plus) (?:de |d'))\s*(\S.*)?$/.exec(q);
  if (swap && !foods.length && gone?.[1] && !/^(?:it|that|this|them|those|one|any|ca|cela)\b/.test(gone[1])) return NOT_FOOD.has(gone[1].split(' ')[0]!) ? lost(last) : { text: 'I don’t know that ingredient, so I can’t suggest a swap for it.', lost: true, about: last };
  if (swap && (foods.length || last.ingredientId) && !has(/\bwhat (?:am i|are we) missing\b/) && !(!wanted && has(/\bwithout\b|\bsans\b/) && has(/\b(?:cook|make|dish|recipe|something|meal|cuisiner)\b/))) {
    const food = foods[0] ?? engine.ingredient(last.ingredientId!);
    // While cooking, it is about the dish on the stove unless another one was named.
    const target = named ?? engine.recipe(ctx.recipeId ?? cooking?.recipeId ?? '') ?? recipe;
    const lines = target ? dish(target).lines : [];
    // "No cream or butter": milk and butter is no help either.
    const uses = (l: { id: string }[]) => l.some((p) => p.id === food.id || foods.some((f) => f.id === p.id));
    const line = lines.find((l) => l.line.id === food.id) ?? lines.find((l) => l.sub && uses(l.sub.use));
    const home = new Set([...ctx.pantry, ...prefs.staples]);
    const options = line ? line.options.filter((o) => !uses(o.sub.use) && (!cooking || target!.id !== cooking.recipeId || o.sub.id !== line.sub?.id || line.line.id !== food.id || line.reason !== 'chosen')).map((o) => ({ ...o.sub, home: o.inKitchen }))
      : engine.catalog.substitutions.filter((s) => s.for === food.id && s.use.every((p) => engine.allowed(p.id, prefs))).sort((a, b) => b.close - a.close).map((s) => ({ ...s, home: s.use.every((p) => home.has(p.id)) }));
    const where = line ? ` in ${target!.title}` : '';
    const tell = { ...about(), ...(target ? { recipeId: target.id } : {}), ingredientId: food.id, topic: 'swap' };
    if (!options.length) return { text: line?.line.role === 'optional' ? `${cap(food.many)} ${plural(food) ? 'are' : 'is'} optional${where}. Leave ${plural(food) ? 'them' : 'it'} out.` : `I don’t know a good swap for ${food.many}${where}.`, ask: [`What can I cook without ${food.many}?`], about: tell };
    const n = target && target.id === cooking?.recipeId ? cooking.servings : servings;
    const reply = swapReply(food, line, target, n, tell, '', options);
    return foods.length > 1 && !reply.ask ? { ...reply, ask: foods.slice(1, 3).map((f) => `What can I use instead of ${f.many}?`) } : reply;
  }

  // "Is it halal?", "are the pancakes vegan?"
  const diet = dietIn(refusal?.rest ?? q);
  if (diet && has(/^(?:is|are|does|est)\b|\bcontains?\b/) && (recipe || foods.length)) {
    const list = foods.length && !named ? foods : recipe!.lines.map((l) => engine.ingredient(l.id));
    const subject = foods.length && !named ? names(foods) : recipe!.title;
    const out = new Set<Trait>(dietExcludes[diet]);
    const bad = list.filter((i) => i.traits.some((t) => out.has(t)));
    const unsure = list.filter((i) => i.custom && !i.checked && !bad.includes(i));
    const isAre = foods.length && !named && (foods.length > 1 || plural(foods[0]!)) ? 'are' : 'is';
    if (bad.length) return { text: `No, ${subject} ${isAre} not ${DIET_NAME[diet]}${foods.length && !named ? '' : `, because of ${names(bad)}`}.`, ask: bad.slice(0, 2).map((i) => `What can I use instead of ${i.many}?`), about: about(foods[0] ? { ingredientId: foods[0].id } : {}) };
    const meat = diet === 'halal' && list.some((i) => i.traits.includes('meat'));
    return { text: `${unsure.length ? `As far as I can tell, ${subject} ${isAre} ${DIET_NAME[diet]}, but I can’t check ${names(unsure)}. Read the label.` : meat ? `${subject} ${foods.length && !named ? 'has' : 'has'} no pork or alcohol. Whether the meat is halal depends on where you buy it.` : `Yes, ${subject} ${isAre} ${DIET_NAME[diet]}. Packaged foods vary, so check labels if you have an allergy.`}`, about: about() };
  }

  // Kitchen: "I have eggs and milk", "what do I have?"
  if (has(/\b(?:what(?:'s| is| do i have)? in my (?:kitchen|fridge|pantry)|what do i have|my ingredients)\b/)) {
    const mine = ctx.pantry.map((id) => engine.ingredient(id));
    return mine.length ? { text: `You have ${names(mine)}.`, ask: ['What can I cook?'], about: last } : { text: 'Your kitchen is empty. Tap what you have, or tell me: “I have eggs and rice”.', act: { kind: 'open', label: 'Open Kitchen', screen: 'Kitchen' }, about: last };
  }
  const cookWord = has(/\b(?:cook|make|eat|dinner|lunch|breakfast|meal|dish|dishes|recipes?|ideas?|suggest\w*|something|hungry|surprise|cuisiner|manger|diner|recettes?|plats?|autre chose)\b/);
  if (foods.length && !cookWord && has(/^(?:i|we|j)\b.*\b(?:have|got|bought|ai|avons|achete)\b|^add\b|^ajoute/)) {
    const fresh = foods.filter((i) => !ctx.pantry.includes(i.id) && !prefs.staples.includes(i.id));
    return fresh.length ? { text: `Add ${names(fresh)} to your kitchen?`, act: { kind: 'pantry', label: `Add ${names(fresh)}`, add: fresh.map((i) => i.id) }, about: { ingredientId: fresh[0]!.id } }
      : { text: `${cap(names(foods))} ${foods.length > 1 || plural(foods[0]!) ? 'are' : 'is'} already in your kitchen.`, ask: ['What can I cook?'], about: { ingredientId: foods[0]!.id } };
  }
  if (foods.length && !cookWord && has(/^(?:remove|delete|used up|i finished|finished|i used|enleve|retire)\b/)) {
    const mine = foods.filter((i) => ctx.pantry.includes(i.id));
    return mine.length ? { text: `Take ${names(mine)} out of your kitchen?`, act: { kind: 'pantry', label: `Remove ${names(mine)}`, remove: mine.map((i) => i.id) }, about: last } : { text: `${cap(names(foods))} ${foods.length > 1 || plural(foods[0]!) ? 'aren’t' : 'isn’t'} in your kitchen.`, about: last };
  }

  // App questions, unless a dish or an ingredient is clearly the subject.
  const help = HELP.find(([re]) => re.test(q));
  const aboutApp = has(/\b(?:how (?:do|can|to)|where|can (?:i|you)|what (?:are|can)|is there|help|app|comment|ou)\b/) || q.split(' ').length <= 3;
  if (!wanted && help && aboutApp && !named && !(foods.length && cookWord) && !(cookWord && (diet || minutesMax(q)))) return { text: help[1], ...(help[2] ? { act: help[2] } : {}), about: last };

  // One dish: missing, amounts, time, scaling.
  if (recipe && has(/\b(?:missing|need to buy|shopping|buy|acheter|manque)\b/)) {
    const d = dish(recipe);
    const need = together(d.missing.flatMap((l) => l.amounts));
    if (d.blocked) return refuse(d);
    return need.length ? { text: `For ${recipe.title} (${people_(servings)}) you still need ${joinWords(need.map(say))}.`, ask: need.slice(0, 2).map((a) => `What can I use instead of ${engine.ingredient(a.id).many}?`), about: about({ topic: 'missing' }) }
      : { text: `You have everything for ${recipe.title}${swapped(d).length ? `, with ${joinWords(swapped(d))}` : ''}.`, act: { kind: 'cook', label: 'Start cooking', recipeId: recipe.id }, about: about({ topic: 'missing' }) };
  }
  // A steak depends on how this person likes it.
  const LIKED: [RegExp, string][] = [[/\bmedium[ -]?rare\b|\bsaignante?\b/, 'medium-rare'], [/\bmedium[ -]?well\b/, 'medium-well'], [/\bwell[ -]?(?:done|cooked)\b|\bbien cuite?\b/, 'well-done'], [/\brare\b|\bbleue?\b/, 'rare'], [/\bmedium\b|\ba point\b/, 'medium']];
  const liked = LIKED.find(([re]) => re.test(q))?.[1];
  if ((has(/\bsteaks?\b|\bbifteck\b|\bentrecote\b/) || (last.topic === 'steak' && liked)) && (liked || has(/\bhow (?:long|do|to|should|can|many minutes)\b|\btemperature\b|\bdone(?:ness)?\b|\bcuisson\b|\bflip\b|\bturn\b/)) && !has(/\bwhat can\b|\binstead\b|\bstir[ -]?fry\b/)) {
    const d = cookedAs(liked ?? prefs.steak);
    return { text: `For ${d.name}, cook a 2.5 cm steak about ${d.side} minutes on each side over high heat. Take it off at ${d.off} °C in the middle and rest it 5 minutes, which brings it to about ${d.end} °C. It should be ${d.look}.${steakWarning(d) ? `\n${steakWarning(d)}` : ''}`,
      ask: doneness.filter((x) => x.id !== d.id).map((x) => `Steak, ${x.name}`), about: { ingredientId: 'steak', topic: 'steak' } };
  }
  if (has(/\bhow (?:do i know|to tell|can i tell)\b|\b(?:temperature|cooked through|done|raw|undercooked|safe|leftovers?|reheat|cuisson)\b/)) {
    const safe = SAFE.find(([re]) => re.test(q));
    const food = foods[0];
    if (safe || food?.done) return { text: [safe?.[1], !safe && food?.done ? `${cap(food.many)} ${plural(food) ? 'are' : 'is'} ready when ${food.done}.` : ''].filter(Boolean).join(' '), about: { ...last, ...(food ? { ingredientId: food.id } : {}) } };
  }
  // How long an egg takes depends on how it is cooked, so that is asked when it isn't said.
  const eggs = foods.length === 1 && foods[0]!.id === 'egg' && !named;
  const method = EGG.find(([re]) => re.test(q));
  if ((eggs && (has(/\bhow long\b|\bhow many minutes\b|\bcombien de temps\b|\bminutes?\b/) || (method && has(/\bhow (?:do|to|can|should)\b|\bcomment\b/)))) || (last.topic === 'egg' && method && (!foods.length || eggs)))
    return method ? { text: method[1], ask: EGG_ASK.filter((x) => !method[0].test(clean(x))), about: { ingredientId: 'egg', topic: 'egg' } }
      : { text: 'How do you want to cook them?', ask: EGG_ASK, about: { ingredientId: 'egg', topic: 'egg' } };
  if (has(/\bhow long\b|\bhow many minutes\b|\bcombien de temps\b/) || (foods.length === 1 && foods[0]!.mins && !named && has(/\bhow (?:do|to|can|should)\b.*\b(?:cook|boil|fry|make|prepare)\b/))) {
    if (foods[0]?.mins && !named) return { text: `${cap(foods[0].many)}${/^cut|^slice/.test(foods[0].prep ?? '') ? ` (${foods[0].prep})` : ''} usually ${plural(foods[0]) ? 'take' : 'takes'} about ${minutes(foods[0].mins)}${foods[0].done ? `. Look for: ${foods[0].done}` : ''}.`, about: { ...last, ingredientId: foods[0].id } };
    if (recipe && !(foods.length && !named)) return { text: `${recipe.title}: about ${minutes(recipe.minutes)}.`, ask: ['What am I missing?', 'Show me the steps'], about: about({ topic: 'time' }) };
    if (foods[0]) return { text: `I don’t have a cooking time for ${foods[0].many}. Open a dish that uses ${plural(foods[0]) ? 'them' : 'it'} and follow its timer.`, about: { ...last, ingredientId: foods[0].id } };
  }
  const amounts = has(/\b(?:how (?:much|many)|quantit\w*|amounts?|ingredients?|what do i need|combien|scale|double|half)\b/) || (people !== undefined && (!cookWord || !!named || pointing));
  if (recipe && amounts && !(cookWord && !named && has(/\bwhat can\b|\bsomething\b/))) {
    const factor = has(/\bdouble\b/) ? recipe.servings * 2 : has(/\bhalf\b/) ? Math.max(1, Math.round(recipe.servings / 2)) : undefined;
    const n = people ?? factor ?? servings;
    const d = dish(recipe, n);
    const only = foods.find((f) => recipe.lines.some((l) => l.id === f.id));
    if (only && !(named && !has(/\bhow (?:much|many)\b|\bcombien\b/))) {
      const l = d.lines.find((x) => x.line.id === only.id)!;
      const amount = amountFor(l.line, n / recipe.servings, isBaking(recipe));
      return { text: amount.qty ? `${recipe.title} for ${n}: ${say(amount)}.` : `Add ${only.many} to taste.`, about: { recipeId: recipe.id, ingredientId: only.id, topic: 'amount', servings: n } };
    }
    if (foods.length && !named && has(/\bhow (?:much|many)\b/)) return { text: `${recipe.title} doesn’t use ${foods[0]!.many}.`, about: about() };
    const need = new Set(d.missing.flatMap((l) => l.amounts.map((a) => a.id)));
    const list = together(d.lines.flatMap((l) => l.amounts)).map((a) => `• ${say(a)}${a.qty ? '' : ', to taste'}${need.has(a.id) ? ' (not in your kitchen)' : ''}`);
    return { text: `${recipe.title} for ${n}:\n${list.join('\n')}`, ask: ['Show me the steps', 'What am I missing?'], about: { recipeId: recipe.id, topic: 'amount', servings: n } };
  }

  if (!named && has(/\bhow (?:do|to|can)\b.*\b(?:make|cook|prepare|bake)\b|\bcomment (?:faire|preparer|cuisiner)\b|\brecipe for\b/)) return { text: 'I don’t have a recipe for that. You can add one from a photo, a link or text, and then I can walk you through it.', act: { kind: 'open', label: 'Add a recipe', screen: 'Add' }, ask: ['What can I cook?'], about: last };

  // "What should I use first?"
  const urgent = urgency(Object.fromEntries(Object.entries(ctx.soon ?? {}).filter(([id]) => ctx.pantry.includes(id))), ctx.today ?? '1970-01-01');
  if (has(/\b(?:use|cook|eat|finish)\b.*\b(?:first|soon|up)\b|\bexpir\w*\b|\bgo(?:es|ing)? (?:off|bad)\b|\buse[- ]by\b|\bperime\w*\b/) && !named) {
    const open = { kind: 'open' as const, label: 'Open Use it soon', screen: 'Soon' as const };
    const marked = Object.entries(ctx.soon ?? {}).filter(([id]) => ctx.pantry.includes(id));
    if (!marked.length || foods.length || !ctx.today) return { text: 'In Kitchen, tap “Use it soon” and pick what you want to finish. You can add a date. Dishes that use it then come first.', act: open, about: last };
    const day = ctx.today;
    const p = last.without ? withExclusion(ctx.prefs, last.without) : ctx.prefs;
    const list = marked.map(([id, by]) => `• ${engine.ingredient(id).name}: ${isPast(by, day) ? 'past your date, so check it before you use it' : soonText(by, day).toLowerCase()}`);
    const best = engine.suggest(ctx.pantry, p, { limit: 80, urgent }).filter((s) => soonIn(s, urgent).length && !engine.unsure(s, p).length).slice(0, 3);
    return { text: `To use soon:\n${list.join('\n')}${best.length ? '\n\nThese dishes help:' : ''}`, ...(best.length ? { dishes: best.map((s) => ({ id: s.recipe.id, note: `Uses ${joinWords(soonIn(s, urgent).map((id) => engine.ingredient(id).many))}${s.missing.length ? `, missing ${joinWords(s.missing.map((l) => engine.ingredient((l.amounts[0] ?? l.line).id).many))}` : ''}` })) } : {}), act: open, about: { topic: 'dishes', dishes: best.map((s) => s.recipe.id), ...(last.without ? { without: last.without } : {}) } };
  }

  // Suggestions.
  const limit = minutesMax(q);
  const cuisine = (['Italian', 'Middle Eastern', 'Indian', 'East Asian', 'Mexican', 'French', 'Greek', 'American'] as const).find((c) => q.includes(c.toLowerCase())) ?? (has(/\b(?:asian|chinese|japanese|thai)\b/) ? 'East Asian' : has(/\b(?:arab|egyptian|lebanese|moroccan)\b/) ? 'Middle Eastern' : undefined);
  const more = has(/\b(?:something else|another|other|more|autre)\b/) && !!last.dishes;
  if (!named && (wanted || cookWord || limit || more || cuisine || diet || (foods.length && q.split(' ').length <= foods.length * 3 + 1))) {
    const want = foods;
    const p: Preferences = { ...prefs, maxMinutes: limit ?? prefs.maxMinutes, diets: diet ? [...new Set([...prefs.diets, diet])] : prefs.diets };
    const pantry = [...new Set([...ctx.pantry, ...want.map((i) => i.id)])];
    const seen = more ? last.dishes! : [];
    const found = engine.suggest(pantry, p, { limit: 80, urgent }).filter((s) => !seen.includes(s.recipe.id) && (!cuisine || s.recipe.cuisine === cuisine)
      && (!diet || s.lines.every((l) => l.amounts.every((a) => { const i = engine.ingredient(a.id); return !i.custom || i.checked; })))
      && (!without || s.lines.every((l) => l.amounts.every((a) => { const i = engine.ingredient(a.id); return without.traits.length ? vouched(i, without.traits) : !i.custom; })))
      && want.every((i) => s.lines.some((l) => l.amounts.some((a) => a.id === i.id || a.id === `canned_${i.id}es`))))
      // Dishes written for what was asked come before ones that only take it as a swap.
      .sort((a, b) => Number(want.some((i) => !a.recipe.lines.some((l) => l.id === i.id))) - Number(want.some((i) => !b.recipe.lines.some((l) => l.id === i.id)))).slice(0, 3);
    const ask = found.length ? ['Something else', ...(limit ? [] : ['Something under 20 minutes'])] : ['What can I cook?'];
    if (refusal && !refusal.only && !refusal.allergic && wanted?.because && wanted.ids.length) ask.unshift(`Only without ${names(wanted.ids.map((id) => engine.ingredient(id)))}`);
    const kept = without ? { without } : {};
    const with_ = [want.length ? ` with ${names(want)}` : '', without ? ` without ${without.because ? 'any ' : ''}${without.label.replace(/ and (?=[^,]*$)/, ' or ')}${without.because ? `, because of ${joinWords(without.because)}` : ''}` : '', limit ? ` in ${minutes(limit)} or less` : ''].join('');
    if (!pantry.length) return { text: 'Tell me what you have first, like “I have eggs, rice and onions”, or tap it in Kitchen.', act: { kind: 'open', label: 'Open Kitchen', screen: 'Kitchen' }, about: last };
    if (!found.length) return { text: more ? 'That’s all that fits what you have.' : `I found nothing${cuisine ? ` ${cuisine}` : ''}${diet ? ` ${DIET_NAME[diet]}` : ''}${with_} that fits your kitchen and preferences.`, ask, about: { topic: 'dishes', dishes: seen, ...kept } };
    return {
      text: more && !without ? 'How about these?' : `Here ${found.length === 1 ? 'is one' : `are ${found.length}`}${diet ? ` ${DIET_NAME[diet]}` : ''}${cuisine ? ` ${cuisine}` : ''} ${found.length === 1 ? 'dish' : 'dishes'}${with_}${without ? `. ${CHECKED}${without.allergic ? ' To hide it everywhere, add it under “Never use” in Preferences.' : ''}` : ':'}`,
      ...(refusal?.allergic ? { act: { kind: 'open' as const, label: 'Open Preferences', screen: 'Preferences' as const } } : {}),
      dishes: found.map((s) => ({ id: s.recipe.id, note: `${minutes(s.recipe.minutes)}, ${replaced(s).length ? `${joinWords(replaced(s))}${s.missing.length ? ', ' : ''}` : ''}${s.missing.length ? `missing ${joinWords(s.missing.map((l) => engine.ingredient((l.amounts[0] ?? l.line).id).many))}` : replaced(s).length ? '' : swapped(s).length ? `with ${swapped(s)[0]}` : 'you have everything'}` })),
      ask, about: { recipeId: found[0]!.recipe.id, topic: 'dishes', servings: people ?? prefs.servings, dishes: [...seen, ...found.map((s) => s.recipe.id)], ...kept },
    };
  }

  if (named && dish(named).blocked) return refuse(dish(named));
  if (named) return { text: `${named.title}, ${minutes(named.minutes)}. ${named.blurb}`.trim(), dishes: [{ id: named.id, note: 'Open the recipe' }], ask: ['What am I missing?', 'Show me the steps', 'For 4 people'], about: about({ topic: 'dish' }) };
  if (help) return { text: help[1], ...(help[2] ? { act: help[2] } : {}), about: last };
  if (foods.length === 1) {
    const i = foods[0]!;
    const g = weights[i.id]?.pcs && inGrams(i.id, { qty: 1, unit: 'pcs' });
    return { text: `${cap(i.many)}: ${[ctx.pantry.includes(i.id) ? 'in your kitchen' : 'not in your kitchen', g ? `about ${g} g each` : '', i.done ? `ready when ${i.done}` : ''].filter(Boolean).join(', ')}.`, ask: [`What can I cook with ${i.many}?`, `What can I use instead of ${i.many}?`], about: { ingredientId: i.id } };
  }
  return lost(last);
}

const people_ = (n: number) => (n === 1 ? '1 serving' : `${n} servings`);
const plural = (i: Ingredient) => i.many !== i.one || /[^s]s$/.test(i.many);
