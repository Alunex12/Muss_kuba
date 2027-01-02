import { plainFractions } from './engine.ts';
import { foodNames } from './foods.ts';
import { ingredients } from './ingredients.ts';

/**
 * Translating a recipe with a translator that knows nothing about recipes, such as the one on a phone.
 * It never gets to see an amount, a unit or a temperature: those are taken out first and written back by the app.
 * What doesn't come back the way it went in isn't used.
 */
export type Lang = 'en' | 'fr' | 'ar';
export type Say = (text: string) => Promise<string>;

// Common words that the three languages, and their neighbours Spanish, Italian and German, don't share.
const WORDS: Record<'en' | 'fr', Set<string>> = {
  en: new Set('the and with until into for over then from your them add chop heat cook stir mix fry bake boil simmer serve pour place cut slice minutes onion golden water salt oven bowl pan'.split(' ')),
  fr: new Set('les des du et une dans avec pendant jusqu au aux puis sur faire ajouter ajoutez mélanger mélangez cuire couper coupez verser versez laisser laissez émincer émincez servir servez chauffer farine sucre beurre œufs oignon oignons eau sel four poêle'.split(' ')),
};
/** Null when it is another language, or too little to tell. */
export function languageOfText(text: string): Lang | null {
  const arabic = text.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (arabic > 3 && arabic >= latin * 0.7) return 'ar';
  const words = new Set(text.toLowerCase().match(/\p{L}+/gu) ?? []);
  const count = (l: 'en' | 'fr') => [...words].filter((w) => WORDS[l].has(w)).length;
  const [en, fr] = [count('en'), count('fr')];
  return Math.max(en, fr) < 2 || en === fr ? null : en > fr ? 'en' : 'fr';
}

type Form = string | [one: string, many: string];
/** How a unit is written in any of the three languages, and how the app writes it. An amount is never converted. */
const UNITS: { read: RegExp; temperature?: true; write: Record<Lang, Form> }[] = [
  { read: /tablespoons?|tbsps?\.?|tbs\.?|c(?:uill(?:[eè]res?)?)?\.? ?[àa] ?(?:soupe|s\.?)|c[àa]s|(?:ملعقة|ملاعق) (?:كبيرة|طعام|أكل)/i, write: { en: 'tbsp', fr: 'c. à soupe', ar: ['ملعقة كبيرة', 'ملاعق كبيرة'] } },
  { read: /teaspoons?|tsps?\.?|c(?:uill(?:[eè]res?)?)?\.? ?[àa] ?(?:caf[eé]|c\.?)|c[àa]c|(?:ملعقة|ملاعق) (?:صغيرة|شاي)/i, write: { en: 'tsp', fr: 'c. à café', ar: ['ملعقة صغيرة', 'ملاعق صغيرة'] } },
  { read: /fluid ounces?|fl\.? ?oz\.?/i, write: { en: 'fl oz', fr: 'fl oz', ar: ['أونصة سائلة', 'أونصات سائلة'] } },
  { read: /ounces?|oz\.?|أونص(?:ة|ات)/i, write: { en: 'oz', fr: 'oz', ar: ['أونصة', 'أونصات'] } },
  // A French "livre" is 500 g, so an English pound keeps its own sign.
  { read: /pounds?|lbs?\.?/i, write: { en: 'lb', fr: 'lb', ar: ['رطل', 'أرطال'] } },
  { read: /cups?|tasses?|كوب|أكواب|كأس/i, write: { en: ['cup', 'cups'], fr: ['tasse', 'tasses'], ar: ['كوب', 'أكواب'] } },
  { read: /kilogram(?:me)?s?|kilos?|kgs?|كيلو ?(?:غرام|جرام)|كيلو|ك[غج]م?/i, write: { en: 'kg', fr: 'kg', ar: 'كغ' } },
  { read: /milligram(?:me)?s?|mg/i, write: { en: 'mg', fr: 'mg', ar: 'ملغ' } },
  { read: /gram(?:me)?s?|gr?|[غج]رام(?:ا|ًا)?|[غج]م?/i, write: { en: 'g', fr: 'g', ar: 'غ' } },
  { read: /millilit(?:er|re)s?|ml|ملي?لتر|مل/i, write: { en: 'ml', fr: 'ml', ar: 'مل' } },
  { read: /centilit(?:er|re)s?|cl|سنتيلتر|سل/i, write: { en: 'cl', fr: 'cl', ar: 'سل' } },
  { read: /d[ée]cilit(?:er|re)s?|dl|ديسيلتر|دل/i, write: { en: 'dl', fr: 'dl', ar: 'دل' } },
  { read: /lit(?:er|re)s?|l|لترات|لتر/i, write: { en: 'l', fr: 'l', ar: ['لتر', 'لترات'] } },
  { read: /(?:[°º˚] ?|(?:degrees?|degrés?) )(?:C(?:elsius)?|celsius)|C|(?:درجة )?مئوية|° ?م/, temperature: true, write: { en: '°C', fr: '°C', ar: '°م' } },
  { read: /(?:[°º˚] ?|(?:degrees?|degrés?) )(?:F(?:ahrenheit)?|fahrenheit)|F|(?:درجة )?فهرنهايت|° ?ف/, temperature: true, write: { en: '°F', fr: '°F', ar: '°ف' } },
  { read: /[°º˚]/, temperature: true, write: { en: '°', fr: '°', ar: '°' } },
];
const ALL = UNITS.map((u) => ({ ...u, read: new RegExp(`^[ \\u00a0\\u202f-]?(?:${u.read.source})(?![\\p{L}\\d])`, `u${u.read.flags}`) }));
const CUP = ALL.find((u) => u.write.en[1] === 'cups')!;

const ONE = '\\d+ \\d\\/\\d|\\d+\\/\\d+|\\d+:\\d\\d|\\d+(?:[.,]\\d+)?';
const NUMBER = new RegExp(`(?<![\\p{L}\\d])(?:${ONE})(?: ?[–-] ?(?:${ONE}))?`, 'gu');
const western = (t: string) => t.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/(\d)٫(\d)/g, '$1.$2');

function written(n: string, form: Form, to: Lang): string {
  if (typeof form === 'string') return form;
  const last = n.split(/[–-]/).at(-1)!.trim();
  const whole = Number(last.replace(',', '.'));
  const value = Number.isNaN(whole) ? last.split(' ').reduce((sum, p) => sum + (p.includes('/') ? Number(p.split('/')[0]) / Number(p.split('/')[1]) : Number(p)), 0) : whole;
  return form[to === 'ar' ? (Number.isInteger(value) && value >= 3 && value <= 10 ? 1 : 0) : to === 'fr' ? (value >= 2 ? 1 : 0) : value > 1 ? 1 : 0];
}

/** The unit right after a number, and how much of the text it takes. */
function unitAfter(n: string, rest: string): { u: (typeof ALL)[number]; length: number } | undefined {
  for (const u of ALL) {
    const hit = u.read.exec(rest)?.[0];
    if (hit === undefined) continue;
    // "180 C" is a temperature, "2 C flour" is two cups, and a small number with an F is neither.
    const letter = /^[ -]?([CF])$/.exec(hit)?.[1];
    if (!letter || Number(n.split(/[ –-]/)[0]!.replace(',', '.')) >= 50) return { u, length: hit.length };
    return letter === 'C' ? { u: CUP, length: hit.length } : undefined;
  }
  return undefined;
}

/** After these, "2 cups" isn't an amount of the next word. */
const NOT_OF = /^ (?:of|and|or|in|at|to|per|each|from|for|into|then|more|total|until|over|on|with|plus|if|as|is|are|was)\b/i;

/** Puts a number of three digits in the place of everything that has to stay exactly as it is. Translators carry numbers over as they are. */
function protect(text: string, from: Lang, to: Lang): { text: string; kept: Map<string, string>; measured: boolean } {
  const kept = new Map<string, string>();
  const taken = new Set(text.match(/\d+/g) ?? []);
  let measured = false;
  let next = 731;
  let out = '';
  let at = 0;
  for (const m of text.matchAll(NUMBER)) {
    if (m.index < at) continue;
    const n = m[0];
    const rest = text.slice(m.index + n.length);
    const unit = unitAfter(n, rest);
    while (taken.has(String(next))) next += 11;
    const token = String(next);
    next += 11;
    // Without these marks, "1 1/2" turns around in an Arabic sentence.
    const number = to === 'ar' && /[ –]/.test(n) ? `\u2066${n}\u2069` : n;
    const sign = unit && written(n, unit.u.write[to], to);
    kept.set(token, sign ? `${number}${unit.u.temperature && (to === 'en' || sign === '°') ? '' : ' '}${sign}` : number);
    out += text.slice(at, m.index) + token;
    at = m.index + n.length + (unit?.length ?? 0);
    if (unit) measured = true;
    // "731 flour" reads badly in any language. "731 of flour" doesn't.
    if (unit && !unit.u.temperature && from === 'en' && /^ \p{Ll}/u.test(text.slice(at)) && !NOT_OF.test(text.slice(at))) out += ' of';
  }
  return { text: out + text.slice(at), kept, measured };
}

const list = (t: string) => [...t.matchAll(/\d+/g)].map((m) => m[0]).sort().join(' ');

/** The names of the app's foods in one language, longest first. */
const foods = (l: Lang): { id: string; name: string }[] =>
  (l === 'en' ? ingredients.map((i) => ({ id: i.id, all: [i.name, i.one, i.many] })) : Object.entries(foodNames[l]).map(([id, f]) => ({ id, all: [f.name, f.one, f.many] })))
    .flatMap(({ id, all }) => [...new Set(all.map((n) => n.toLowerCase()))].map((name) => ({ id, name }))).sort((a, b) => b.name.length - a.name.length);
const known: Partial<Record<Lang, { id: string; name: string; word: RegExp }[]>> = {};
const foodWords = (l: Lang) => (known[l] ??= foods(l).map((f) => ({ ...f, word: new RegExp(`(?<!\\p{L})${f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu') })));
const nameIn = (l: Lang, id: string) => (l === 'en' ? ingredients.find((i) => i.id === id) : foodNames[l][id]);
const count = (t: string) => t.split(/[\s’']+/).length;

/** "Hacher cilantro": a food that the translator didn't know is called what the app calls it. */
function nameFoods(out: string, source: string, from: Lang, to: Lang): string {
  let t = out;
  for (const { id, name: was, word } of foodWords(from)) {
    const food = nameIn(to, id);
    const name = food && (was === nameIn(from, id)?.one.toLowerCase() ? food.one : food.many);
    // "Oil" is olive oil to the app. In a recipe it can be any oil, so a name that says more isn't used.
    if (!name || count(name) > count(was) || source.search(word) < 0 || t.search(word) < 0 || foodWords(to).some((f) => f.id === id && t.search(f.word) >= 0)) continue;
    t = t.replace(word, (w) => (/^\p{Lu}/u.test(w) ? name[0]!.toUpperCase() + name.slice(1) : name));
  }
  return t;
}

/** One sentence, or null when what came back can't be trusted. */
async function sentence(text: string, from: Lang, to: Lang, say: Say): Promise<string | null> {
  const safe = protect(text, from, to);
  const back = (t: string) => t.replace(/\d+/g, (n) => safe.kept.get(n) ?? n);
  if (!/\p{L}{2}/u.test(safe.text)) return back(safe.text);
  const first = western(await say(safe.text)).trim();
  if (first && list(first) === list(safe.text)) return back(nameFoods(first, text, from, to));
  // "2 eggs" can need its real number to be understood. A measure can't be checked in someone else's words, so it gets no second chance.
  if (safe.measured) return null;
  const second = western(await say(text)).trim();
  return second && list(second) === list(text) ? nameFoods(second, text, from, to) : null;
}

/** The text in another language, or the text itself when an amount didn't come through. Fails only when the translator does. */
export async function translateText(text: string, from: Lang, to: Lang, say: Say): Promise<string> {
  if (from === to) return text;
  const parts = western(plainFractions(text)).split(/((?<=[.!?؟…])\s+(?=\p{Lu}|\p{Script=Arabic})|\n+)/u);
  const out: string[] = [];
  for (const [i, p] of parts.entries()) {
    const t = i % 2 || !p.trim() ? p : await sentence(p, from, to, say);
    if (t === null) return text;
    out.push(t);
  }
  return out.join('');
}
