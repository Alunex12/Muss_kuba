import { cueText } from './cues.ts';
import type { Reply } from './assistant.ts';
import { timerAsk } from './timers.ts';
import type { ResolvedStep } from './types.ts';

/** A page to turn, or a question for the helper: a timer, or something that has run out. */
export type Command = 'next' | 'repeat' | 'back' | { ask: string };

const SAY: [RegExp, Command][] = [
  [/^(?:next(?: (?:step|one|please))?|(?:the )?next step|continue|go on)$/, 'next'],
  [/^(?:repeat(?: (?:it|that|this|step|the step|please))?|(?:say|read) (?:it|that) again|again|one more time)$/, 'repeat'],
  [/^(?:(?:go |step )?back(?: (?:one|please|one step))?|previous(?: (?:step|one))?)$/, 'back'],
];
/**
 * What was asked for. Only when it is all that was said: a kitchen is full of talk, and "next week" or "put it back" must not turn the page.
 * Saying the word twice counts once.
 */
export function commandIn(heard: string): Command | null {
  const words = heard.toLowerCase().replace(/[^a-z ]+/g, ' ').trim().split(/\s+/).filter((w, i, all) => w !== all[i - 1]);
  while (words.length > 1 && /^(?:ok|okay|hey|please|um|uh|and|now)$/.test(words[0]!)) words.shift();
  const q = words.join(' ');
  return SAY.find(([re]) => re.test(q))?.[1] ?? asked(heard);
}

const GONE = /^(?:i have no|i've no|i don't have(?: any)?|(?:i'm|i am|we're|we are) out of|(?:i|we) ran out of|there's no) (?:more )?[a-z]+(?: [a-z]+){0,2}$/;
const IDLE = /^what (?:can|should) i (?:do|prepare|get ready) (?:meanwhile|in the meantime|now)$/;
/** Whether it is about a food is for the helper to find out. Here it only has to sound like a request. */
function asked(heard: string): Command | null {
  const q = heard.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:(?:ok|okay|hey|please|um|uh|and|now) )+/, '');
  return timerAsk(q)?.named || GONE.test(q) || IDLE.test(q) ? { ask: q } : null;
}

const UNITS: [RegExp, string, string][] = [[/g/, 'gram', 'grams'], [/kg/, 'kilo', 'kilos'], [/ml/, 'milliliter', 'milliliters'], [/l/, 'liter', 'liters'], [/tsp/, 'teaspoon', 'teaspoons'], [/tbsp/, 'tablespoon', 'tablespoons'], [/min/, 'minute', 'minutes'], [/cm/, 'centimeter', 'centimeters'], [/mm/, 'millimeter', 'millimeters']];
const FRACTION: Record<string, string> = { '1/2': 'half', '1/4': 'a quarter', '3/4': 'three quarters', '1/3': 'a third', '2/3': 'two thirds', '1/8': 'an eighth', '3/8': 'three eighths', '5/8': 'five eighths', '7/8': 'seven eighths' };

/** Written amounts as someone would say them: "1 1/2 tsp" is "1 and a half teaspoons". */
export function speakable(text: string): string {
  let t = text.replace(/\s*°\s*C\b/g, ' degrees').replace(/(\d)\s*[–-]\s*(?=\d)/g, '$1 to ');
  for (const [re, one, many] of UNITS) t = t.replace(new RegExp(`((?:\\d+ )?\\d+/\\d+|\\d+(?:[.,]\\d+)?) ?(${re.source})\\b`, 'g'), (_, n: string) => `${n} ${/^1$/.test(n) ? one : /^\d\/\d$/.test(n) ? `~${one}` : many}`);
  return t
    .replace(/(\d+) (1\/2|[13]\/4|[12]\/3|[1357]\/8)(?![\d/])/g, (_, n: string, f: string) => `${n} and ${f === '1/2' ? 'a half' : FRACTION[f]}`)
    .replace(/(1\/2|[13]\/4|[12]\/3|[1357]\/8)(?![\d/])( ~)?/g, (_, f: string, unit?: string) => `${FRACTION[f]}${unit ? (f === '1/2' ? ' a ' : ' of a ') : ''}`)
    .replace(/~/g, '').replace(/\s+/g, ' ').trim();
}

/** An answer as it is read aloud. The swaps only by name: three of them with amounts and advice is too much to listen to. */
export function spokenReply(r: Reply): string {
  const text = r.swaps?.length ? `${r.text.split('\n')[0]!.replace(/:$/, '')}, you can use ${r.swaps.map((s) => s.label.replace(/^Use /, '')).join(', or ')}. Open the helper to see the amounts and choose.`
    : r.text.split('\n').map((l) => l.replace(/^• /, '').trim()).filter(Boolean).map((l) => (/[.!?:]$/.test(l) ? l : `${l}.`)).join(' ');
  return speakable(text.replace(/(\d+) h\b/g, (_, n: string) => `${n} ${n === '1' ? 'hour' : 'hours'}`).replace(/(\d+) s\b/g, (_, n: string) => `${n} ${n === '1' ? 'second' : 'seconds'}`));
}

/** A step as it is read aloud. */
export function spokenStep(step: ResolvedStep, at: number, total: number): string {
  const dot = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
  return speakable([`Step ${at + 1} of ${total}.`, ...(step.tasks ?? [step.text]).map(dot), ...(step.cue ? [dot(cueText(step.cue))] : []), ...step.notes.map(dot)].join(' '));
}
