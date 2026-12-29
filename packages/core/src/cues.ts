import type { Cue } from './types.ts';

/** When to stir or turn during a timed step. Our own recipes say it themselves. For recipes people add, it is read from the words. */
export const stir = (every: number): Cue => ({ do: 'stir', every });
export const turn = (at: number): Cue => ({ do: 'turn', every: at, once: true });
export const turnEvery = (every: number): Cue => ({ do: 'turn', every });

/** Only clear instructions count. "4 minutes per side" gives none, because that timer already ends when it is time to turn. */
export function cueIn(text: string, minutes: number): Cue | undefined {
  if (minutes < 2 || /\b(?:per|each|chaque|par) (?:side|face|cote|côté)\b/i.test(text)) return undefined;
  if (/\b(?:turn(?:ing)?|flip(?:ping)?)(?: (?:it|them))?(?: over)? (?:once|halfway|half way)\b|\bhalfway through\b[^.]*\b(?:turn|flip)|\bretourn\w+[^.]*\bmi-cuisson\b|\bà mi-cuisson\b[^.]*\bretourn/i.test(text)) return turn(minutes / 2);
  if (/\b(?:without|don['’]?t|do not|avoid|never|no|sans) (?:stir\w*|remuer)\b|\b(?:constantly|continuously|all the time|sans arr[êe]t|constamment)\b/i.test(text)) return undefined;
  if (!/\bstirring\b|\bstir (?:often|frequently|regularly|occasionally|now and then|from time to time|every)\b|\ben remuant\b|\bremue[rz] (?:souvent|régulièrement|de temps)/i.test(text)) return undefined;
  const said = /\bevery (\d+) min/i.exec(text)?.[1];
  const every = said ? Number(said) : /\b(?:often|frequently|regularly|souvent|régulièrement)\b/i.test(text) ? 2 : /\b(?:occasionally|now and then|from time to time|once in a while|de temps en temps)\b/i.test(text) ? 5 : 3;
  return every > 0 && every < minutes ? stir(every) : undefined;
}

const long = (n: number) => (n === 1 ? 'minute' : `${Math.floor(n) || ''}${n % 1 ? `${n >= 1 ? ' ' : ''}1/2` : ''} min`);
/** "Stir every 2 min", "Turn over after 4 min". */
export const cueText = (c: Cue): string => (c.do === 'stir' ? `Stir every ${long(c.every)}` : c.once ? `Turn over after ${c.every === 1 ? '1 min' : long(c.every)}` : `Turn every ${long(c.every)}`);
export const cueNow = (c: Cue): string => (c.do === 'stir' ? 'Stir now' : 'Turn it over now');
