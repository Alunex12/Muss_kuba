import type { Engine } from './engine.ts';
import { joinWords } from './engine.ts';
import { draftLines, type Draft } from './import.ts';
import { normalize } from './names.ts';

/** Turns "1 chopped onion" into a first step, "Chop the onion.", unless the steps already say it. */

const VERBS: Record<string, string> = {
  chopped: 'chop', sliced: 'slice', diced: 'dice', minced: 'mince', grated: 'grate', peeled: 'peel', crushed: 'crush', shredded: 'shred', cubed: 'cube', halved: 'halve', quartered: 'quarter', mashed: 'mash', melted: 'melt', softened: 'soften',
  beaten: 'beat', whisked: 'whisk', drained: 'drain', rinsed: 'rinse', washed: 'wash', toasted: 'toast', trimmed: 'trim', deseeded: 'deseed', pitted: 'pit', cored: 'core', zested: 'zest', julienned: 'julienne',
};
/** Word stem in a list, the verb to write, and how steps already say it. */
const FRENCH: [string, string, string][] = [
  ['hache', 'hacher', 'hach(?:er|ez)'], ['emince', 'émincer', 'eminc(?:er|ez)'], ['cisele', 'ciseler', 'cisel(?:er|ez)'], ['rape', 'râper', 'rap(?:er|ez)'], ['epluche', 'éplucher', 'epluch(?:er|ez)'], ['pele', 'peler', 'pel(?:er|ez)'],
  ['ecrase', 'écraser', 'ecras(?:er|ez)'], ['fondu', 'faire fondre', 'fondre'], ['battu', 'battre', 'batt(?:re|ez)'],
];
const WORD = new RegExp(`\\b(?:(finely|thinly|roughly|coarsely|thickly|lightly|freshly)\\s+)?(${Object.keys(VERBS).join('|')})\\b`, 'gi');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function prepSteps(draft: Draft, engine: Engine, steps: string[] = draft.steps.split('\n')): string[] {
  const said = steps.map(normalize);
  const jobs = new Map<string, { names: string[]; say: (names: string) => string }>();
  const need = (key: string, name: string, say: (names: string) => string, verbs: string[]) => {
    const bare = normalize(name).replace(/s$/, '');
    if (said.some((s) => s.includes(bare) && verbs.every((v) => new RegExp(`\\b(?:${v})\\b`).test(s)))) return;
    const job = jobs.get(key) ?? { names: [], say };
    if (!job.names.includes(name)) job.names.push(name);
    jobs.set(key, job);
  };
  for (const line of draft.ingredients.split('\n')) {
    const t = normalize(line);
    const words = [...t.matchAll(WORD)];
    const cut = /\bcut (?:in|into) ([^,;()]+)/.exec(t)?.[1]?.trim();
    const french = FRENCH.filter(([stem]) => new RegExp(`\\b${stem}(?:e|s|es)?\\b`).test(t));
    const coupe = /\bcoupee?s? en ([a-z]+)/.exec(t)?.[1];
    if (!words.length && !cut && !french.length && !coupe) continue;
    const found = draftLines({ ...draft, ingredients: line }, engine)[0];
    const name = (found?.name ?? '').split(' ').filter((w) => !FRENCH.some(([stem]) => new RegExp(`^${stem}(?:e|s|es)?$`).test(normalize(w)))).join(' ')
      .replace(WORD, ' ').replace(/\b(?:cut (?:in|into)|coup[ée]e?s? en)\b.*$/i, '').replace(/[,;()]/g, ' ').replace(/\s+/g, ' ').replace(/^(?:\s*and\b)+|(?:\band\s*)+$/gi, '').trim();
    if (!name) continue;
    // Bought that way: canned chopped tomatoes, minced beef, sliced bread.
    const packed = /\b(?:cans?|canned|tins?|tinned|jars?|boites?|conserve)\b/.test(t) || found!.ingredient.id === 'canned_tomatoes';
    const todo = words.filter(([, , w]) => !((packed && /^(?:chopped|crushed|peeled|diced|sliced)$/.test(w!)) || (w === 'minced' && found!.ingredient.traits.includes('meat'))
      || (w === 'sliced' && /\bbread\b/.test(t)) || (w === 'crushed' && /\bflakes\b/.test(t)) || (w === 'shredded' && /\bcoconut\b/.test(t))));
    if (todo.length) {
      const verb = cap(joinWords([...new Set(todo.map(([, how, w]) => `${how ? `${how} ` : ''}${VERBS[w!]}`))]));
      need(verb, name, (n) => `${verb} the ${n}.`, todo.map(([, , w]) => VERBS[w!]!));
    }
    if (cut) need(`cut ${cut}`, name, (n) => `Cut the ${n} into ${cut}.`, ['cut']);
    for (const [stem, verb, re] of french) if (!packed && !(stem === 'hache' && found!.ingredient.traits.includes('meat'))) need(verb, name, (n) => `${cap(verb)} : ${n}.`, [re]);
    if (coupe && !packed) { const shape = coupe.replace(/^des$/, 'dés').replace(/^lamelle$/, 'lamelles'); need(`couper ${shape}`, name, (n) => `Couper en ${shape} : ${n}.`, ['coup(?:er|ez)']); }
  }
  return [...jobs.values()].map(({ names, say }) => say(joinWords(names)));
}

export function withPrep(draft: Draft, engine: Engine): Draft {
  const extra = prepSteps(draft, engine);
  return extra.length ? { ...draft, steps: [...extra, draft.steps].filter(Boolean).join('\n') } : draft;
}
