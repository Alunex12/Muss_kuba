import { joinWords } from './engine.ts';
import type { Recipe } from './types.ts';

/**
 * Guesses what someone feels like eating, one question at a time. Each answer makes some dishes more likely and others less.
 * The next question is the one that would tell the most, and it stops as soon as one dish stands out.
 */
export type Feel = 'cozy' | 'fresh' | 'spicy' | 'sweet' | 'meat' | 'cheese' | 'spoon' | 'hands' | 'crunch' | 'filling' | 'breakfast' | 'pasta' | 'share' | 'quick' | 'oven' | 'rice';
/** Yes 1, a little 0.5, not really -1, don't mind 0. */
export interface Mood { said: Partial<Record<Feel, number>>; not: string[]; ask?: Feel; guess?: string; seed: number }

const QUESTIONS: Record<Feel, [question: string, because: string]> = {
  cozy: ['Is it a blanket-and-sofa kind of moment?', 'something cozy'],
  fresh: ['Do you feel like something fresh and bright?', 'something fresh'],
  spicy: ['Are you up for some heat?', 'some heat'],
  sweet: ['Is your sweet tooth talking?', 'something sweet'],
  meat: ['Are you craving meat or fish?', 'meat or fish'],
  cheese: ['Would something cheesy or creamy make today better?', 'something cheesy or creamy'],
  spoon: ['Do you want something you can eat with a spoon?', 'a spoon'],
  hands: ['Do you want to eat with your hands?', 'eating with your hands'],
  crunch: ['Do you want something with a crunch?', 'some crunch'],
  filling: ['Are you properly hungry?', 'a proper meal'],
  breakfast: ['Is it a breakfast-at-any-hour kind of day?', 'breakfast'],
  pasta: ['Would a bowl of pasta or noodles fix it?', 'pasta or noodles'],
  share: ['Do you want something to put in the middle of the table and share?', 'something to share'],
  quick: ['Do you want to be eating within 20 minutes?', 'something quick'],
  oven: ['Would you rather let the oven do the work?', 'the oven doing the work'],
  rice: ['Does rice sound right?', 'rice'],
};

const LETTER: Record<string, Feel> = { z: 'cozy', f: 'fresh', h: 'spicy', s: 'sweet', c: 'cheese', p: 'spoon', n: 'hands', k: 'crunch', g: 'filling', b: 'breakfast', t: 'share' };
/** What each dish feels like. Meat, pasta, rice, time and oven are read from the recipe itself. */
const FEELS: Record<string, string> = {
  shakshuka: 'zhbt', 'tomato-pasta': 'zg', 'mushroom-pasta': 'zcg', bolognese: 'zg', 'chicken-rice': 'zg', 'chickpea-curry': 'zhpg', 'lentil-soup': 'zp', 'fried-rice': 'g', 'glazed-salmon': 'g', 'chicken-noodles': 'g',
  pancakes: 'sbz', 'banana-oat': 'sb', omelette: 'cb', 'potato-leek': 'zpc', tacos: 'nhkt', quesadillas: 'cnk', 'greek-salad': 'fck', kofta: 'nt', 'tuna-spaghetti': 'f', 'garlic-shrimp': 't', 'peanut-noodles': 'fk', 'french-toast': 'sbz',
  'roast-eggplant': 'zt', carbonara: 'zcg', koshari: 'zhgk', ful: 'bpt', hummus: 'tn', tabbouleh: 'f', fattoush: 'fk', 'baba-ganoush': 'tn', 'baked-falafel': 'nkt', shawarma: 'nhg', bamia: 'zpg', 'lamb-couscous': 'zg', 'harissa-couscous': 'hg',
  'halloumi-salad': 'fc', mujaddara: 'zg', 'smashed-cucumber': 'fkh', 'cucumber-salad': 'fk', guacamole: 'fnt', 'beet-orange-salad': 'fk', 'quinoa-bowl': 'fg', 'avocado-toast': 'bnk', 'tuna-sandwich': 'nk', 'corn-fritters': 'nkb', 'caprese-pasta': 'fc',
  margherita: 'cntzg', 'spinach-ricotta-bake': 'zcg', 'mac-and-cheese': 'zcg', 'shepherds-pie': 'zg', ratatouille: 'zp', 'steak-broccoli': 'g', 'fish-tacos': 'nfkt', 'baked-fish': 'f', 'dill-salmon': 'f', 'rosemary-chicken': 'zg',
  'butter-chicken': 'zhcpg', 'spinach-dal': 'zph', 'aloo-gobi': 'hg', 'pumpkin-soup': 'zp', minestrone: 'zpg', 'chicken-corn-soup': 'zp', 'banana-bread': 'sbz', 'chocolate-cookies': 'sknz', brownies: 'szn', 'rice-pudding': 'szp',
  'overnight-oats': 'sbpf', 'mango-lassi': 'sf', 'stuffed-dates': 'sn', 'steak-garlic-butter': 'g', 'steak-mushroom': 'zcg',
  'molokhia-chicken': 'zpg', 'chicken-noodle-soup': 'zp', 'kale-bean-soup': 'zp', 'tomato-soup': 'zp', 'beef-stew': 'zpg', chili: 'zhpg', 'chickpea-tagine': 'zg', 'shrimp-curry': 'hp', 'tuscan-chicken': 'zcg', 'crispy-chicken-bake': 'zckg', 'sesame-chicken': 'gk', 'chicken-fajitas': 'nht',
  'yogurt-roast-chicken': 'zgt', 'crispy-fish-peas': 'k', 'stuffed-peppers': 'zg', 'pesto-gnocchi': 'zf', 'cacio-e-pepe': 'zc', 'potato-gratin': 'zct', 'leek-quiche': 'zct', 'burrata-tomatoes': 'fct', muhammara: 'tnh', coleslaw: 'fkt', crepes: 'sbt', 'yogurt-cake': 'sbt', 'apple-crumble': 'szkp', basbousa: 'snt', 'bread-om-ali': 'szp', 'date-bites': 'sn',
};
export const hasFeel = (id: string): boolean => id in FEELS;

/** `meat` is about the dish as it will be cooked: carbonara with mushrooms has none. The rest is about the dish itself. */
export function feelsOf(r: Recipe, meat: boolean): Set<Feel> {
  const out = new Set<Feel>([...(FEELS[r.id] ?? '')].map((x) => LETTER[x]!));
  const has = (...ids: string[]) => r.lines.some((l) => l.role !== 'optional' && ids.includes(l.id));
  if (meat) out.add('meat');
  if (has('pasta', 'noodles')) out.add('pasta');
  if (has('rice') && !out.has('sweet')) out.add('rice');
  if (r.minutes <= 20) out.add('quick');
  if (r.steps.some((s) => /\b(?:oven|roast|bake)\b/i.test(s.text))) out.add('oven');
  // Recipes people added have no table, so a few things are read from what is in them.
  if (r.custom) {
    if (has('sugar', 'brown_sugar', 'honey', 'chocolate') && !out.has('meat') && (r.meals?.includes('Dessert') || has('flour', 'chocolate'))) out.add('sweet');
    if (has('chili_flakes', 'chili', 'harissa', 'curry_powder', 'chili_oil')) out.add('spicy');
    if (has('cheddar', 'mozzarella', 'feta', 'halloumi', 'parmesan', 'cream', 'cream_cheese', 'ricotta')) out.add('cheese');
    if (r.meals?.includes('Breakfast')) out.add('breakfast');
    if (r.meals?.includes('Salad')) out.add('fresh');
    if (r.meals?.includes('Soup')) { out.add('spoon'); out.add('cozy'); }
    if (r.meals?.some((m) => m === 'Lunch' || m === 'Dinner')) out.add('filling');
  }
  return out;
}

export interface Candidate { id: string; feels: Set<Feel>; /** How many things are missing. */ missing: number }

/** How likely each dish is, most likely first. What is at home counts, but a clear mood counts more. */
export function rank(list: Candidate[], m: Mood): { id: string; p: number }[] {
  const chance = (has: boolean, v: number) => (v === 1 ? (has ? 0.9 : 0.12) : v === 0.5 ? (has ? 0.62 : 0.38) : v === -1 ? (has ? 0.1 : 0.88) : 1);
  const all = list.filter((c) => !m.not.includes(c.id)).map((c) => ({
    id: c.id, p: (Object.entries(m.said) as [Feel, number][]).reduce((p, [f, v]) => p * chance(c.feels.has(f), v), [1, 0.85, 0.7, 0.55][c.missing] ?? 0.35),
  }));
  const sum = all.reduce((s, x) => s + x.p, 0) || 1;
  return all.map((x) => ({ ...x, p: x.p / sum })).sort((a, b) => b.p - a.p || a.id.localeCompare(b.id));
}

const MOST = 7;
/** The same game twice shouldn't open the same way, and tests need the same result every time. */
const jitter = (seed: number, f: string) => { let h = seed | 0; for (const c of f) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 8) % 1000) / 1000; };

/** The next question, or nothing when it is time to guess. */
export function nextQuestion(list: Candidate[], m: Mood): Feel | undefined {
  const ranked = rank(list, m);
  const asked = Object.keys(m.said).length;
  if (ranked.length < 2 || asked >= MOST || (asked >= 3 && ranked[0]!.p > 0.5) || (asked >= 5 && ranked[0]!.p > 0.3)) return undefined;
  const p = new Map(ranked.map((x) => [x.id, x.p]));
  const open = (Object.keys(QUESTIONS) as Feel[]).filter((f) => !(f in m.said)).map((f) => {
    const yes = list.reduce((s, c) => s + (c.feels.has(f) ? p.get(c.id) ?? 0 : 0), 0);
    return { f, yes, worth: 1 - Math.abs(yes - 0.5) * 2 + jitter(m.seed, f) * (asked < 2 ? 0.6 : 0.08) };
  }).filter((x) => x.yes > 0.04 && x.yes < 0.96).sort((a, b) => b.worth - a.worth);
  return open[0]?.f;
}

export const questionFor = (f: Feel): string => QUESTIONS[f][0];
/** "You wanted something cozy and some heat." Only what was really answered with yes and is true for the dish. */
export function because(m: Mood, feels: Set<Feel>): string {
  const yes = (Object.entries(m.said) as [Feel, number][]).filter(([f, v]) => v > 0 && feels.has(f)).map(([f]) => QUESTIONS[f][1]).slice(0, 3);
  return yes.length ? `You wanted ${joinWords(yes)}.` : '';
}

/** 1, 0.5, -1 or 0 for the four answers and the usual ways to say them. Nothing when it is about something else. */
export function moodAnswer(q: string): number | undefined {
  if (/^(?:i )?(?:(?:do not|don'?t|dont) (?:mind|care|know)|no preference|no idea|either|whatever|any(?:thing)?|not sure|peu importe|je ne sais pas)$/.test(q)) return 0;
  if (/^(?:a (?:little|bit)|(?:kind|sort) of|kinda|maybe|perhaps|probably|un peu|peut etre)$/.test(q)) return 0.5;
  if (/^(?:no|nope|nah|not really|not today|no thanks|non|pas vraiment|pas trop|not that one|not that)$/.test(q)) return -1;
  if (/^(?:yes|yeah|yep|yup|sure|definitely|absolutely|of course|oui|carrement|exactly)(?: (?:please|that's it|thats it|a lot|very much))?$/.test(q)) return 1;
  return undefined;
}
export const MOOD_ASK = ['Yes', 'A little', 'Not really', 'Don’t mind'];
