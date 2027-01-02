import type { Lang } from '@musskuba/core';

/** A translation beside the original: each text with what it became. A step that was edited or swapped simply isn't in it yet. */
export interface Translation { to: Lang; /** False while the original is shown. */ on: boolean; texts: Partial<Record<Lang, Record<string, string>>> }
/** By recipe. */
export type Translations = Record<string, Translation>;
export interface Piece { text: string; from: Lang }

/** Enough for a long recipe with a few swaps. The oldest go first. */
const MOST = 300;

/** Adds to what is there, because the recipe and the cooking screen can show other servings or swaps. */
export function merged(all: Translations, id: string, to: Lang, texts: Record<string, string>): Translations {
  const t = all[id];
  if (!t) return all;
  const next = Object.fromEntries(Object.entries({ ...t.texts[to], ...texts }).slice(-MOST));
  return { ...all, [id]: { ...t, texts: { ...t.texts, [to]: next } } };
}
export const forget = (all: Translations, id: string): Translations => { const { [id]: _, ...rest } = all; return rest; };

/** What still has to be translated, each text once. */
export const wanted = (pieces: Piece[], have: Record<string, string> | undefined, to: Lang): Piece[] =>
  pieces.filter((p, i) => p.from !== to && /\p{L}/u.test(p.text) && !Object.hasOwn(have ?? {}, p.text) && pieces.findIndex((x) => x.text === p.text) === i);

const isLang = (x: unknown): x is Lang => x === 'en' || x === 'fr' || x === 'ar';
const object = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Saved translations, without what is damaged. */
export const tidyTranslations = (x: unknown): Translations => Object.fromEntries(Object.entries(object(x)).flatMap(([id, v]) => {
  const t = object(v);
  if (!isLang(t.to)) return [];
  const texts = Object.fromEntries(Object.entries(object(t.texts)).filter(([l]) => isLang(l)).map(([l, all]) => [l, Object.fromEntries(Object.entries(object(all)).filter(([, s]) => typeof s === 'string'))]));
  return [[id, { to: t.to, on: t.on === true, texts } as Translation]];
}));
