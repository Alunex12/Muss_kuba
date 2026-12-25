import { dietExcludes, formatAmount, formatQty, joinWords, type Engine } from './engine.ts';
import { matchIngredient } from './import.ts';
import { addAmounts, density, inGrams, normalize, singular, weights } from './names.ts';
import type { Amount, Diet, Ingredient, Preferences, Recipe, ResolvedRecipe, Trait, Unit } from './types.ts';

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
  /** What the last answer was about, so "and for 6?" makes sense. */
  about?: About;
}
export interface About { recipeId?: string; ingredientId?: string; topic?: string; step?: number; servings?: number; dishes?: string[] }
export type Screen = 'Add' | 'Preferences' | 'Kitchen' | 'Recipes' | 'Saved' | 'Ingredient';
export interface Reply {
  text: string;
  dishes?: { id: string; note: string }[];
  /** Follow-up questions to offer as buttons. */
  ask?: string[];
  act?: { kind: 'pantry'; label: string; add?: string[]; remove?: string[] } | { kind: 'open'; label: string; screen: Screen } | { kind: 'cook'; label: string; recipeId: string };
  about: About;
}

export const starters = ['What can I cook?', 'Something under 20 minutes', 'What can I use instead of eggs?', 'How do I add a recipe?'];

const NUMBER: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', deux: '2', trois: '3', quatre: '4', cinq: '5', huit: '8', dix: '10' };
const clean = (t: string) => normalize(t).replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/¾/g, '0.75').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)(?=[a-z°])/g, '$1 ').replace(/[^a-z0-9.'°/ -]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/-/g, ' ')
  .split(' ').map((w) => NUMBER[w] ?? w).filter(Boolean).join(' ');

/** One letter wrong, missing or swapped. Only used for longer words. */
function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0;
  while (a[i] === b[i] && i < a.length) i += 1;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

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
    let found = matchIngredient(all, gram.join(' '));
    if (!found && n === 1 && gram[0]!.length > 4) found = all.find((i) => [i.one, i.many, i.name].some((x) => near(singular(normalize(x)), singular(gram[0]!))));
    if (!found) continue;
    used.fill(true, at, at + n);
    if (!out.some((o) => o.i.id === found.id)) out.push({ at, i: found });
  }
  return { foods: out.sort((a, b) => a.at - b.at).map((o) => o.i), words: new Set(words.filter((_, i) => used[i]).map(singular)) };
}

const PLAIN = new Set('with and the a of in pot one dish recipe soup quick easy creamy fluffy weeknight roast roasted fried red black butter style homemade best cheese'.split(' ').map(singular));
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

const DIETS: [RegExp, Diet][] = [[/\bvegan\b|\bvegetalien/, 'vegan'], [/\bvegetarian|\bveggie\b|\bvegetarien|\bmeatless\b|\bno meat\b|\bsans viande\b/, 'vegetarian'], [/\bhalal\b/, 'halal'], [/\bgluten/, 'gluten-free'],
  [/\b(?:dairy|lactose|laitier)/, 'dairy-free'], [/\bnuts?\b(?= free|\b)|\bnoix\b/, 'nut-free'], [/\bshellfish\b|\bcrustace/, 'shellfish-free']];
const dietIn = (q: string): Diet | undefined => DIETS.find(([re]) => re.test(q))?.[1];
const DIET_NAME: Record<Diet, string> = { vegan: 'vegan', vegetarian: 'vegetarian', halal: 'halal', 'gluten-free': 'gluten-free', 'dairy-free': 'dairy-free', 'nut-free': 'nut-free', 'shellfish-free': 'free of shellfish' };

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
  return n < 0.13 ? `less than ¼ ${unit}` : `${formatQty(n, 'pcs')} ${unit}${unit === 'cup' && n > 1 ? 's' : ''}`;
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
  [/\b(?:instagram|insta|reel)\b/, 'Paste the Instagram link under “Add a recipe”. Instagram doesn’t give captions to other apps, so take a screenshot of the caption and add it there. I join two overlapping screenshots into one recipe, and the link is kept.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\btik ?tok\b/, 'Paste the TikTok link under “Add a recipe”. The app reads the caption, and the words on the cover picture if the caption isn’t enough. For steps shown only in the video, save the video and add it from your library.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\bpinterest|\bpins?\b/, 'Paste the pin under “Add a recipe”. Pinterest only gives a title and a small picture, so a screenshot of the pin works better. If the pin leads to a recipe website, paste that link: the whole recipe comes in.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\b(?:add|create|new|make|custom|own)\b.*\bingredients?\b|\bicons?\b|\bemoji\b/, 'In Kitchen, tap “Add your own ingredient”. Give it a name, then pick a drawing, a jar color, an emoji or a photo as its icon.', { kind: 'open', label: 'Add an ingredient', screen: 'Ingredient' }],
  [/\b(?:add|import|upload|save|scan|enter|ajouter)\b.*\b(?:recipes?|recettes?|photos?|pictures?|screenshots?|videos?|links?|website)\b|\bscan(?:ner)?\b|\bscreenshot/, 'Open “Add a recipe”. You can use photos, screenshots, a video with words on screen, a link, or paste the text. Everything is read on this device, and you check it before saving.', { kind: 'open', label: 'Add a recipe', screen: 'Add' }],
  [/\bdark\b|\blight (?:mode|theme)\b|\btheme\b|\bmode sombre\b/, 'Preferences has “Same as phone”, “Light” and “Dark”.', { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }],
  [/\b(?:delete|remove|edit|change)\b.*\b(?:recipe|dish)\b/, 'Open a recipe you added, then tap Edit or Delete under its name. The built-in dishes can’t be changed.', { kind: 'open', label: 'Open Recipes', screen: 'Recipes' }],
  [/\b(?:allerg\w*|avoid|diet|preferences?|regime)\b/, 'Set your diet and what you avoid in Preferences. Dishes that don’t fit are hidden or get a swap. Always read labels if you have an allergy: the app can’t see what’s in a packet.', { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }],
  [/\btimers?\b|\balarm\b/, 'Open a dish and tap “Start cooking”. Steps with a time show a timer button, and several timers can run at once.'],
  [/\b(?:favou?rites?|saved?|heart)\b/, 'Tap the heart on a dish to save it. Saved dishes are in the Saved tab.', { kind: 'open', label: 'Open Saved', screen: 'Saved' }],
  [/\b(?:offline|internet|wifi|privacy|private|data|account|subscription|abonnement)\b/, 'I work offline, with no account and no subscription. What you type stays on this device, and I forget the conversation when the app closes.'],
  [/\b(?:who|what) are you\b|\bare you (?:an? )?(?:ai|robot|human|bot|chatgpt)\b|\bwhat can you do\b|\bhelp\b|\baide\b/, 'I’m Muss Kuba’s built-in helper. I follow rules and look things up in the recipes on this device, so I’m quick and work offline, but I’m not an AI that can chat about anything. I can suggest dishes, find swaps, scale amounts, convert units, read out steps and explain the app.'],
];

const SAFE: [RegExp, string][] = [
  [/\b(?:chicken|poultry|turkey|poulet|dinde)\b/, 'Cook chicken and turkey until the thickest part reaches 74 °C (165 °F), with no pink meat and clear juices.'],
  [/\b(?:beef|mince|minced|burger|kofta|lamb|boeuf|agneau)\b/, 'Cook minced meat until the middle reaches 71 °C (160 °F), with no pink left. Whole cuts of beef and lamb are considered safe from 63 °C (145 °F) after a 3 minute rest.'],
  [/\b(?:fish|salmon|tuna|poisson|saumon)\b/, 'Fish is done at 63 °C (145 °F), when it turns opaque and flakes easily.'],
  [/\b(?:shrimps?|prawns?|crevettes?)\b/, 'Shrimp are done when they are pink, opaque and curled.'],
  [/\b(?:eggs?|oeufs?)\b/, 'Eggs are safest when both the yolk and the white are firm. Dishes with egg should reach 71 °C (160 °F).'],
  [/\b(?:leftovers?|reheat|restes)\b/, 'Put leftovers in the fridge within 2 hours, eat them within 3 to 4 days, and reheat them to 74 °C (165 °F).'],
];

export function answer(question: string, ctx: Context): Reply {
  const { engine, prefs } = ctx;
  const q = clean(question);
  const last = ctx.about ?? {};
  const { foods, words: foodWords } = ingredientsIn(q, engine);
  const named = recipeIn(q, engine, foodWords);
  const pointing = /\b(?:it|this|that|them|ca|cette|ce)\b/.test(q);
  const here = engine.recipe(ctx.recipeId ?? '');
  const recipe = named ?? (/\b(?:it|this|that|same|dish|recipe|step|steps|next|for \d+)\b/.test(q) || !foods.length ? engine.recipe(last.recipeId ?? '') ?? here : here ?? engine.recipe(last.recipeId ?? ''));
  const people = servingsIn(q);
  const servings = people ?? (recipe && recipe.id === last.recipeId ? last.servings : undefined) ?? (recipe && recipe.id === ctx.recipeId ? ctx.servings : undefined) ?? prefs.servings;
  const dish = (r: Recipe, n = servings): ResolvedRecipe => engine.resolve(r, ctx.pantry, prefs, { servings: n });
  const about = (more: About = {}): About => ({ ...(recipe ? { recipeId: recipe.id, servings } : {}), ...more });
  const has = (re: RegExp) => re.test(q);
  const say = (a: Amount) => {
    const i = engine.ingredient(a.id);
    return `${formatAmount(a)} ${a.unit === 'can' ? i.many.replace(/^canned /, '') : a.unit === 'pcs' && a.qty <= 1 ? i.one : i.many}`.trim();
  };
  /** A swap can bring in something the dish already has, such as sugar for honey. Shown once. */
  const together = (list: Amount[]) => list.reduce<Amount[]>((out, a) => {
    const at = out.findIndex((x) => x.id === a.id);
    const sum = at < 0 ? null : addAmounts(a.id, out[at]!, a);
    return sum ? out.map((x, i) => (i === at ? { id: a.id, qty: sum.qty, unit: sum.unit } : x)) : [...out, a];
  }, []);
  const swapped = (r: ResolvedRecipe) => r.swaps.filter((l) => l.line.role !== 'optional').map((l) => `${joinWords(l.amounts.map((a) => engine.ingredient(a.id).many))} instead of ${engine.ingredient(l.line.id).many}`);

  if (!q) return { text: 'Ask me about a dish, a swap or the app.', ask: starters, about: last };
  if (has(/^(?:hi|hello|hey|salam|salut|bonjour|good (?:morning|evening|afternoon))(?: \w+)?$/)) return { text: 'Hello! What are we cooking?', ask: starters, about: last };
  if (has(/^(?:thanks?|thank you|merci|shukran|great|perfect|ok|okay|cool|nice)\b.{0,12}$/)) return { text: 'You’re welcome. Enjoy your meal!', about: last };

  // Health questions that a rule must not answer.
  if (has(/\b(?:pregnant|pregnancy|enceinte|diabet\w*|baby|infant|bebe|medication|medicine|poison\w*)\b/) || (has(/\b(?:safe|ok|okay|still good|eat|bad|expired?|off)\b/) && has(/\b(?:smells?|mou?ld\w*|expired?|expiry|past (?:its|the)|out of date|left out|days? old|weeks? old|perime)\b/)))
    return { text: 'I can’t judge that safely. If food smells odd, has mold, or sat out for more than 2 hours, throw it away. For health questions, ask a doctor or pharmacist.', about: last };

  if (has(/\ballerg\w*/)) return { text: 'Set what you can’t eat in Preferences, and dishes with it are hidden or get a swap. Always read labels too: I can’t see what’s in a packet.', act: { kind: 'open', label: 'Open Preferences', screen: 'Preferences' }, about: last };
  if (!named && has(/\b(?:pork|bacon|ham|lard|porc|jambon|wine|beer|alcohol|vin|biere)\b/) && !foods.length) return { text: 'Muss Kuba’s own recipes have no pork or alcohol, so I can’t help with that one.', ask: ['What can I cook?'], about: last };

  const converted = has(/\b(?:swap|instead|substitute|replace)\b/) ? null : convert(q, foods);
  if (converted) return { text: converted, about: { ...last, ...(foods[0] ? { ingredientId: foods[0].id } : {}), topic: 'convert' } };

  // Steps, read out while cooking.
  const nth = /\b(?:step|etape)\s+(\d{1,2})\b/.exec(q);
  const next = has(/\b(?:next|suivante?|after that|then what)\b/);
  const again = has(/\b(?:repeat|again|current step|previous|last step|repete)\b/);
  if (recipe && (nth || next || again || has(/\b(?:steps|method|instructions?|how (?:do|to|can) (?:i |you |we )?(?:make|cook|prepare)|walk me|etapes|comment (?:faire|preparer|cuisiner))\b/)) && (named || nth || next || again || pointing || !has(/\b(?:how|comment)\b/)) && !(foods.length && !named && !nth && !next && !again && has(/\bhow\b/) && !has(/\b(?:it|this)\b/))) {
    const steps = engine.steps(dish(recipe));
    const from = last.recipeId === recipe.id && last.step !== undefined ? last.step : recipe.id === ctx.recipeId && ctx.step !== undefined ? ctx.step : -1;
    if (nth || next || again) {
      const at = nth ? Number(nth[1]) - 1 : next ? from + 1 : has(/\bprevious\b/) ? from - 1 : has(/\blast step\b/) ? steps.length - 1 : Math.max(from, 0);
      const st = steps[at];
      if (!st) return { text: at >= steps.length ? `${recipe.title} has ${steps.length} steps, so that was the last one. Enjoy!` : 'That’s before the first step.', about: about({ step: from }) };
      return { text: `Step ${at + 1} of ${steps.length}. ${st.text}${st.minutes ? ` (${minutes(st.minutes)})` : ''}${st.notes.length ? `\n${st.notes.join('\n')}` : ''}`, ask: at + 1 < steps.length ? ['Next step'] : [], about: about({ step: at, topic: 'steps' }) };
    }
    return { text: `${recipe.title}, ${minutes(recipe.minutes)}:\n${steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')}`, act: { kind: 'cook', label: 'Start cooking', recipeId: recipe.id }, ask: ['What am I missing?'], about: about({ topic: 'steps', step: -1 }) };
  }

  // Swaps: "instead of eggs", "I don't have milk", "sans beurre".
  const swap = has(/\b(?:instead|substitut\w*|replac\w*|swaps?|alternatives?|remplace\w*|a la place)\b|\b(?:no|out of|without|don'?t have|dont have|haven'?t got|ran out of|run out of|missing|sans|pas de|plus de)\b/) || (last.topic === 'swap' && has(/^(?:and|what about|how about|et)\b/));
  if (swap && (foods.length || last.ingredientId) && !has(/\bwhat (?:am i|are we) missing\b/) && !(has(/\bwithout\b|\bsans\b/) && has(/\b(?:cook|make|dish|recipe|something|meal|cuisiner)\b/))) {
    const food = foods[0] ?? engine.ingredient(last.ingredientId!);
    const line = recipe && dish(recipe).lines.find((l) => l.line.id === food.id);
    const home = new Set([...ctx.pantry, ...prefs.staples]);
    const options = line ? line.options.map((o) => ({ ...o.sub, home: o.inKitchen }))
      : engine.catalog.substitutions.filter((s) => s.for === food.id && s.use.every((p) => engine.allowed(p.id, prefs))).sort((a, b) => b.close - a.close).map((s) => ({ ...s, home: s.use.every((p) => home.has(p.id)) }));
    const where = line ? ` in ${recipe!.title}` : '';
    const tell = about({ ingredientId: food.id, topic: 'swap' });
    if (!options.length) return { text: line?.line.role === 'optional' ? `${cap(food.many)} ${plural(food) ? 'are' : 'is'} optional${where}. Leave ${plural(food) ? 'them' : 'it'} out.` : `I don’t know a good swap for ${food.many}${where}.`, ask: [`What can I cook without ${food.many}?`], about: tell };
    const shown = options.filter((o, i) => options.findIndex((x) => x.use.map((p) => p.id).join() === o.use.map((p) => p.id).join()) === i).slice(0, 3);
    return { text: `Instead of ${food.many}${where}:\n${shown.map((o) => {
      const what = cap(joinWords(o.use.map((p) => engine.ingredient(p.id).many)));
      const amount = line ? `${joinWords(o.use.map((p) => `${formatAmount({ qty: line.line.qty * (servings / recipe!.servings) * p.ratio, unit: p.unit ?? line.line.unit })} ${engine.ingredient(p.id).many}`))}. ` : '';
      return `• ${what}${o.home ? ' (you have it)' : ''}. ${amount}${o.note}`;
    }).join('\n')}${line ? '' : '\nWhich one works depends on the dish. Tell me what you’re making for exact amounts.'}`, about: tell };
  }

  // "Is it halal?", "are the pancakes vegan?"
  const diet = dietIn(q);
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
  const cookWord = has(/\b(?:cook|make|eat|dinner|lunch|breakfast|meal|dish|dishes|recipes?|ideas?|suggest\w*|something|hungry|surprise|cuisiner|manger|diner|recettes?|plats?)\b/);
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
  if (help && aboutApp && !named && !(foods.length && cookWord) && !(cookWord && (diet || minutesMax(q)))) return { text: help[1], ...(help[2] ? { act: help[2] } : {}), about: last };

  // One dish: missing, amounts, time, scaling.
  if (recipe && has(/\b(?:missing|need to buy|shopping|buy|acheter|manque)\b/)) {
    const d = dish(recipe);
    const need = together(d.missing.flatMap((l) => l.amounts));
    if (d.blocked) return { text: `${recipe.title} doesn’t fit your preferences, and there’s no swap for it.`, about: about() };
    return need.length ? { text: `For ${recipe.title} (${people_(servings)}) you still need ${joinWords(need.map(say))}.`, ask: need.slice(0, 2).map((a) => `What can I use instead of ${engine.ingredient(a.id).many}?`), about: about({ topic: 'missing' }) }
      : { text: `You have everything for ${recipe.title}${swapped(d).length ? `, with ${joinWords(swapped(d))}` : ''}.`, act: { kind: 'cook', label: 'Start cooking', recipeId: recipe.id }, about: about({ topic: 'missing' }) };
  }
  if (has(/\bhow (?:do i know|to tell|can i tell)\b|\b(?:temperature|cooked through|done|raw|undercooked|safe|leftovers?|reheat|cuisson)\b/)) {
    const safe = SAFE.find(([re]) => re.test(q));
    const food = foods[0];
    if (safe || food?.done) return { text: [safe?.[1], !safe && food?.done ? `${cap(food.many)} ${plural(food) ? 'are' : 'is'} ready when ${food.done}.` : ''].filter(Boolean).join(' '), about: { ...last, ...(food ? { ingredientId: food.id } : {}) } };
  }
  if (has(/\bhow long\b|\bhow many minutes\b|\bcombien de temps\b/) || (foods.length === 1 && foods[0]!.mins && !named && has(/\bhow (?:do|to|can|should)\b.*\b(?:cook|boil|fry|make|prepare)\b/))) {
    if (foods[0]?.mins && !named) return { text: `${cap(foods[0].many)} usually ${plural(foods[0]) ? 'take' : 'takes'} about ${minutes(foods[0].mins)}${foods[0].done ? `. Look for: ${foods[0].done}` : ''}.`, about: { ...last, ingredientId: foods[0].id } };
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
      const amount = formatAmount({ qty: l.line.qty * n / recipe.servings, unit: l.line.unit });
      return { text: amount ? `${recipe.title} for ${n}: ${say({ id: only.id, qty: l.line.qty * n / recipe.servings, unit: l.line.unit })}.` : `Add ${only.many} to taste.`, about: { recipeId: recipe.id, ingredientId: only.id, topic: 'amount', servings: n } };
    }
    if (foods.length && !named && has(/\bhow (?:much|many)\b/)) return { text: `${recipe.title} doesn’t use ${foods[0]!.many}.`, about: about() };
    const need = new Set(d.missing.flatMap((l) => l.amounts.map((a) => a.id)));
    const list = together(d.lines.flatMap((l) => l.amounts)).map((a) => `• ${say(a)}${a.qty ? '' : ', to taste'}${need.has(a.id) ? ' (not in your kitchen)' : ''}`);
    return { text: `${recipe.title} for ${n}:\n${list.join('\n')}`, ask: ['Show me the steps', 'What am I missing?'], about: { recipeId: recipe.id, topic: 'amount', servings: n } };
  }

  if (!named && has(/\bhow (?:do|to|can)\b.*\b(?:make|cook|prepare|bake)\b|\bcomment (?:faire|preparer|cuisiner)\b|\brecipe for\b/)) return { text: 'I don’t have a recipe for that. You can add one from a photo, a link or text, and then I can walk you through it.', act: { kind: 'open', label: 'Add a recipe', screen: 'Add' }, ask: ['What can I cook?'], about: last };

  // Suggestions.
  const limit = minutesMax(q);
  const cuisine = (['Italian', 'Middle Eastern', 'Indian', 'East Asian', 'Mexican', 'French', 'Greek', 'American'] as const).find((c) => q.includes(c.toLowerCase())) ?? (has(/\b(?:asian|chinese|japanese|thai)\b/) ? 'East Asian' : has(/\b(?:arab|egyptian|lebanese|moroccan)\b/) ? 'Middle Eastern' : undefined);
  const more = has(/\b(?:something else|another|other|more|autre)\b/) && !!last.dishes;
  if (!named && (cookWord || limit || more || cuisine || diet || (foods.length && q.split(' ').length <= foods.length * 3 + 1))) {
    const no = has(/\bwithout\b|\bsans\b|\bno\b/) ? foods : [];
    const want = no.length ? [] : foods;
    const p: Preferences = { ...prefs, avoid: [...prefs.avoid, ...no.map((i) => i.id)], maxMinutes: limit ?? prefs.maxMinutes, diets: diet ? [...new Set([...prefs.diets, diet])] : prefs.diets };
    const pantry = [...new Set([...ctx.pantry, ...want.map((i) => i.id)])];
    const seen = more ? last.dishes! : [];
    const found = engine.suggest(pantry, p, { limit: 80 }).filter((s) => !seen.includes(s.recipe.id) && (!cuisine || s.recipe.cuisine === cuisine)
      && (!diet || s.lines.every((l) => l.amounts.every((a) => { const i = engine.ingredient(a.id); return !i.custom || i.checked; })))
      && want.every((i) => s.lines.some((l) => l.amounts.some((a) => a.id === i.id || a.id === `canned_${i.id}es`))))
      // Dishes written for what was asked come before ones that only take it as a swap.
      .sort((a, b) => Number(want.some((i) => !a.recipe.lines.some((l) => l.id === i.id))) - Number(want.some((i) => !b.recipe.lines.some((l) => l.id === i.id)))).slice(0, 3);
    const ask = found.length ? ['Something else', ...(limit ? [] : ['Something under 20 minutes'])] : ['What can I cook?'];
    const with_ = [want.length ? ` with ${names(want)}` : '', no.length ? ` without ${names(no)}` : '', limit ? ` in ${minutes(limit)} or less` : ''].join('');
    if (!pantry.length) return { text: 'Tell me what you have first, like “I have eggs, rice and onions”, or tap it in Kitchen.', act: { kind: 'open', label: 'Open Kitchen', screen: 'Kitchen' }, about: last };
    if (!found.length) return { text: more ? 'That’s all that fits what you have.' : `I found nothing${cuisine ? ` ${cuisine}` : ''}${diet ? ` ${DIET_NAME[diet]}` : ''}${with_} that fits your kitchen and preferences.`, ask, about: { topic: 'dishes', dishes: seen } };
    return {
      text: more ? 'How about these?' : `Here ${found.length === 1 ? 'is one' : `are ${found.length}`}${diet ? ` ${DIET_NAME[diet]}` : ''}${cuisine ? ` ${cuisine}` : ''} ${found.length === 1 ? 'dish' : 'dishes'}${with_}:`,
      dishes: found.map((s) => ({ id: s.recipe.id, note: `${minutes(s.recipe.minutes)}, ${s.missing.length ? `missing ${joinWords(s.missing.map((l) => engine.ingredient((l.amounts[0] ?? l.line).id).many))}` : swapped(s).length ? `with ${swapped(s)[0]}` : 'you have everything'}` })),
      ask, about: { recipeId: found[0]!.recipe.id, topic: 'dishes', servings: people ?? prefs.servings, dishes: [...seen, ...found.map((s) => s.recipe.id)] },
    };
  }

  if (named) return { text: `${named.title}, ${minutes(named.minutes)}. ${named.blurb}`.trim(), dishes: [{ id: named.id, note: 'Open the recipe' }], ask: ['What am I missing?', 'Show me the steps', 'For 4 people'], about: about({ topic: 'dish' }) };
  if (help) return { text: help[1], ...(help[2] ? { act: help[2] } : {}), about: last };
  if (foods.length === 1) {
    const i = foods[0]!;
    const g = weights[i.id]?.pcs && inGrams(i.id, { qty: 1, unit: 'pcs' });
    return { text: `${cap(i.many)}: ${[ctx.pantry.includes(i.id) ? 'in your kitchen' : 'not in your kitchen', g ? `about ${g} g each` : '', i.done ? `ready when ${i.done}` : ''].filter(Boolean).join(', ')}.`, ask: [`What can I cook with ${i.many}?`, `What can I use instead of ${i.many}?`], about: { ingredientId: i.id } };
  }
  return { text: 'I didn’t get that. I only know about cooking, your recipes and this app. Try one of these, or say it another way.', ask: starters, about: last };
}

const people_ = (n: number) => (n === 1 ? '1 serving' : `${n} servings`);
const plural = (i: Ingredient) => i.many !== i.one || /[^s]s$/.test(i.many);
