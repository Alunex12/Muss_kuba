import { bundledCatalog, foodNames, type Unit } from '@musskuba/core';
import { ar } from './ar.ts';
import { fr } from './fr.ts';

/**
 * The app is written in English. What goes on the screen passes through `tr`, which looks the whole sentence up in fr.ts or ar.ts.
 * Sentences with something in them, such as "Swap onions", are patterns there. What has no translation stays in English.
 */
export type Lang = 'en' | 'fr' | 'ar';

/** What patterns can use for the parts of a sentence. */
export interface Help {
  /** A food: "onions". */
  food(name: string): string;
  /** "onions, garlic and rice". */
  list(names: string): string;
  /** The whole thing again, for a sentence inside a sentence. */
  all(text: string): string;
}
export interface Pack {
  phrases: Record<string, string>;
  /** Names of dishes, by id. */
  dishes: Record<string, string>;
  patterns: [RegExp, (m: string[], h: Help) => string][];
  /** "2 tbsp oil": the amount, its unit, and the food if there is one. */
  amount(qty: string, unit: Unit | 'l' | '', food: { id: string; name: string } | null): string;
  and(list: string[]): string;
}

const packs: Record<'fr' | 'ar', Pack> = { fr, ar };
const low = (t: string) => t.toLowerCase();
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** English food names, however the app writes them, to their id. */
const ids = new Map<string, string>();
for (const i of bundledCatalog.ingredients) for (const n of [i.many, i.one, i.name]) if (!ids.has(low(n))) ids.set(low(n), i.id);
const titles = new Map(bundledCatalog.recipes.map((r) => [r.title, r.id]));

const QTY = '\\d+ \\d\\/\\d|\\d\\/\\d|\\d+';
const AMOUNT = new RegExp(`^(${QTY})(?: (g|ml|l|tbsp|tsp|cloves?|cans?|handfuls?|slices?)(?![\\p{L}]))?(?: (.+))?$`, 'u');
const UNITS: Record<string, Unit> = { cloves: 'clove', cans: 'can', handfuls: 'handful', slices: 'slice' };

/** Which way a mixed sentence runs is decided by its first letter. These marks keep "1 1/2" and an English sentence in one piece. */
const LTR = '\u2066';
const END = '\u2069';

/** Sentences that only one part of the app says. They are looked at first. */
export type Extra = Pick<Pack, 'phrases' | 'patterns'>;
/** Looks one sentence up. Nothing when it isn't known. */
export function finder(lang: 'fr' | 'ar', extra?: Extra): (text: string) => string | undefined {
  const pack = packs[lang];
  const names = foodNames[lang];

  const food = (name: string): string | undefined => {
    const id = ids.get(low(name));
    const found = id ? names[id] : undefined;
    if (!found) return undefined;
    const it = bundledCatalog.ingredients.find((i) => i.id === id)!;
    const t = name === it.name && it.name !== it.many ? found.name : low(name) === low(it.one) && it.one !== it.many ? found.one : found.many;
    return /^\p{Lu}/u.test(name) ? cap(t) : t;
  };
  const help: Help = {
    food: (n) => food(n) ?? n,
    list: (t) => pack.and(t.split(/, | and /).map((n) => food(n) ?? n)),
    all: (t) => look(t) ?? t,
  };
  const look = (t: string): string | undefined => {
    const known = extra?.phrases[t] ?? pack.phrases[t] ?? food(t) ?? (titles.has(t) ? pack.dishes[titles.get(t)!] : undefined);
    if (known !== undefined) return known;
    const optional = /^(.+), to taste$/.exec(t);
    if (optional && food(optional[1]!)) return `${food(optional[1]!)}${lang === 'ar' ? '، ' : ', '}${pack.phrases['to taste']}`;
    for (const [re, say] of extra ? [...extra.patterns, ...pack.patterns] : pack.patterns) { const m = re.exec(t); if (m) return say(m.map((x) => x ?? ''), help); }
    const a = AMOUNT.exec(t);
    if (a && (a[2] || a[3])) {
      const unit = (UNITS[a[2]!] ?? a[2] ?? '') as Unit | 'l' | '';
      const name = a[3];
      const id = name && (ids.get(low(unit === 'can' ? `canned ${name}` : name)) ?? ids.get(low(name)));
      if (!name || unit || id) return pack.amount(a[1]!, unit, name ? { id: id || '', name } : null);
    }
    // "Mushrooms, Plain yogurt"
    const parts = t.split(/, | and /);
    return parts.length > 1 && parts.every(food) ? pack.and(parts.map((x) => food(x)!)) : undefined;
  };
  return look;
}

export function translator(lang: Lang, missed?: (text: string) => void): (text: string) => string {
  if (lang === 'en') return (t) => t;
  const look = finder(lang);
  const memory = new Map<string, string>();
  const tidy = (t: string, found: boolean): string => {
    if (lang !== 'ar') return t;
    if (!found && /[A-Za-z]{3}/.test(t) && !/\p{Script=Arabic}/u.test(t)) return `${LTR}${t}${END}`;
    return t.replace(/\d+ \d\/\d/g, (n) => `${LTR}${n}${END}`);
  };
  return (text) => {
    const old = memory.get(text);
    if (old !== undefined) return old;
    // Spaces around it matter where a sentence is drawn in pieces.
    const [, before, t, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
    const found = /\p{L}/u.test(t!) ? look(t!) : t;
    if (found === undefined) missed?.(t!);
    const out = `${before}${tidy(found ?? t!, found !== undefined)}${after}`;
    if (memory.size > 3000) memory.clear();
    memory.set(text, out);
    return out;
  };
}

let now: Lang = 'en';
let say = translator('en');
/** Set once, before the app draws. Another language draws the app again from the start. */
export function speak(lang: Lang, missed?: (text: string) => void): void {
  if (lang === now && !missed) return;
  now = lang;
  say = translator(lang, missed);
}
export const language = (): Lang => now;
export const rtl = (): boolean => now === 'ar';
const others = new Map<Lang, (text: string) => string>();
/** The same sentences in a language that isn't the app's, for a translated recipe. */
export const sayIn = (lang: Lang): ((text: string) => string) => { if (!others.has(lang)) others.set(lang, translator(lang)); return others.get(lang)!; };
/** The text in the language of the app. */
export const tr = (text: string): string => say(text);

/** A sentence that isn't translated, such as a step someone wrote: it keeps its own direction inside an Arabic screen. */
export const own = (text: string): string => (rtl() && !/^\P{L}*\p{Script=Arabic}/u.test(text) ? `${LTR}${text}${END}` : text);

/** The first of the phone's languages that the app knows, or English. */
export const languageOf = (choice: 'system' | Lang, phone: string): Lang => {
  if (choice !== 'system') return choice;
  const code = phone.slice(0, 2).toLowerCase();
  return code === 'fr' || code === 'ar' ? code : 'en';
};
