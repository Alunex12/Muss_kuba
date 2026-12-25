import { emptyDraft, matchIngredient, minutesIn, normalize, parseLine, type Draft } from './import.ts';
import type { Ingredient } from './types.ts';

/** Turns text found in a picture, a video or a caption into a recipe draft, using rules only. Nothing leaves the phone. */

export interface TextLine { text: string; x: number; y: number; w: number; h: number }

const median = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 0;

/** Text readers return loose lines. This puts them back in reading order, including cookbook pages with two columns. */
export function arrange(lines: TextLine[]): string[] {
  const all = lines.filter((l) => l.text.trim() && l.h > 0);
  if (all.length < 2) return all.map((l) => l.text.trim());
  const left = Math.min(...all.map((l) => l.x));
  const right = Math.max(...all.map((l) => l.x + l.w));

  // A gutter is a vertical strip that hardly any line crosses, with real text on both sides.
  let gutter: { at: number; crossing: TextLine[] } | null = null;
  for (let i = 25; i <= 75; i += 1) {
    const at = left + ((right - left) * i) / 100;
    const crossing = all.filter((l) => l.x < at && l.x + l.w > at);
    const a = all.filter((l) => l.x + l.w <= at);
    const b = all.filter((l) => l.x >= at);
    if (a.length < 3 || b.length < 3 || crossing.length > all.length * 0.25) continue;
    // "200 g | flour" is a table, not two columns.
    if (median(a.map((l) => l.text.length)) <= 7 || median(b.map((l) => l.text.length)) <= 4) continue;
    if (!gutter || crossing.length < gutter.crossing.length) gutter = { at, crossing };
  }

  const rows = (part: TextLine[]): string[] => {
    const out: TextLine[][] = [];
    for (const l of [...part].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))) {
      const row = out.at(-1);
      const mid = l.y + l.h / 2;
      if (row && Math.abs(mid - median(row.map((r) => r.y + r.h / 2))) < Math.min(l.h, row[0]!.h) * 0.55) row.push(l);
      else out.push([l]);
    }
    return out.map((r) => r.sort((a, b) => a.x - b.x).map((l) => l.text.trim()).join(' '));
  };
  if (!gutter) return rows(all);
  const { at, crossing } = gutter;
  const body = all.filter((l) => !crossing.includes(l));
  let a = body.filter((l) => l.x + l.w <= at);
  let b = body.filter((l) => l.x >= at);
  const topOf = (part: TextLine[]) => Math.min(...part.map((l) => l.y));
  // A title often sits over one column only, ending before the other column starts.
  const start = Math.max(topOf(a), topOf(b));
  const above = body.filter((l) => l.y + l.h <= start);
  const heading = above.length <= 2 ? above : [];
  a = a.filter((l) => !heading.includes(l));
  b = b.filter((l) => !heading.includes(l));
  return [...rows([...heading, ...crossing.filter((l) => l.y < start)]), ...rows(a), ...rows(b), ...rows(crossing.filter((l) => l.y >= start))];
}

const NOISE = [
  /^\d{1,2}:\d{2}(\s*[ap]m)?[^\p{L}]*(4g|5g|lte)?[^\p{L}]*$/iu, /^\d{1,2}[.h]\d{2}$/i, /^\d{1,3}\s?%$/, /^(4g|5g|lte|wifi)$/i, /^@[\w.]+(\s*[•·]?\s*(follow|suivre))?$/i,
  /^[\d.,]+\s?[km]?\s*(likes?|views?|comments?|followers?|shares?|j['’]aime|vues|commentaires|abonnés)\b/i, /^(liked by|view all|voir (tous|les)|add a comment|ajouter un commentaire|aimé par)\b/i,
  /^(follow|following|suivre|share|partager|save|enregistrer|send|reply|répondre|reels?|for you|pour toi|sponsored|sponsorisé|print|imprimer|jump to recipe|advertisement|publicité|more|less|plus|original audio|see translation|voir la traduction|home|search|subscribe|menu)$/i,
  /^(#[\p{L}\d_]+\s*)+$/u, /^(https?:|www\.)/i, /^©/, /^page \d+$/i,
];
const PLUGS = /\b(link in (my )?bio|lien en bio|save this|enregistre[zr]?.{0,20}recette|follow (me|for)|abonne[- ]|tag (a|someone)|double tap|comment ["“”']?\w+["“”']? (and|for|below)|dis[- ]moi en commentaire|bon app[ée]tit|enjoy!*$)/i;

const isNoise = (row: string) => {
  const t = row.trim();
  return t.replace(/[^\p{L}\d¼½¾⅓⅔⅛]/gu, '').length < 2 || NOISE.some((re) => re.test(t));
};

const UNIT = '(?:kg|g|gr|grams?|grammes?|ml|cl|dl|l|lit(?:er|re)s?|cups?|tasses?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|cloves?|gousses?|cans?|tins?|bo[iî]tes?|slices?|tranches?|handfuls?|poign[ée]es?|pinch(?:es)?|pinc[ée]es?|bunch|bouquets?|c\\.? ?[àa] ?\\.?[sc]\\.?|cuill[èe]res? [àa] (?:soupe|caf[ée]))';
const QTY = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])';
const startsWithUnit = new RegExp(`^${QTY}\\s*(?:(?:-|–|to|à)\\s*${QTY}\\s*)?${UNIT}(?![\\p{L}])`, 'iu');
const amountOnly = new RegExp(`^${QTY}\\s*${UNIT}?\\.?$`, 'iu');
const VERBS = new RegExp(`^(?:${[
  'add', 'bake', 'beat', 'blend', 'boil', 'bring', 'brown', 'brush', 'chop', 'coat', 'combine', 'cook', 'cool', 'cover', 'crack', 'cut', 'dice', 'drain', 'drizzle', 'dry', 'fill', 'flip', 'fold', 'fry', 'garnish', 'grate', 'grill', 'heat', 'knead', 'layer', 'leave', 'let', 'marinate', 'mash', 'meanwhile', 'melt', 'mince', 'mix', 'peel', 'place', 'pour', 'preheat', 'press', 'put', 'reduce', 'remove', 'rest', 'rinse', 'roast', 'roll', 'saut[ée]', 'season', 'sear', 'serve', 'shape', 'simmer', 'slice', 'soak', 'spread', 'sprinkle', 'squeeze', 'stir', 'strain', 'take', 'then', 'top', 'toss', 'transfer', 'turn', 'warm', 'wash', 'whisk', 'in a', 'once', 'when',
  'ajoute[zr]?', 'assaisonne[zr]?', 'bat(?:s|tez|tre)', 'chauffe[zr]?', 'coupe[zr]?', 'couvr(?:e|ez|ir)', 'cui(?:s|sez|re)', 'dans', 'dispose[zr]?', 'égoutte[zr]?', 'égrène[zr]?', 'enfourne[zr]?', 'épluche[zr]?', 'étale[zr]?', 'fai(?:s|tes|re)', 'fond(?:s|ez|re)', 'forme[zr]?', 'garni(?:s|ssez|r)', 'incorpore[zr]?', 'laisse[zr]?', 'lave[zr]?', 'mélange[zr]?', 'met(?:s|tez|tre)', 'mixe[zr]?', 'porte[zr]?', 'pétri(?:s|ssez|r)', 'préchauffe[zr]?', 'prépare[zr]?', 'râpe[zr]?', 'réserve[zr]?', 'rince[zr]?', 'sale[zr]?', 'serve[zr]?', 'servir', 'verse[zr]?', 'puis', 'pendant',
].join('|')})(?![\\p{L}])`, 'iu');

const INGREDIENTS = /^(?:the\s+|les\s+)?(?:ingr[ée]d[il1]ents?|you(?:['’]ll| will)? need|what you(?:['’]ll)? need|il (?:vous |te )?faut)\b[^\n]{0,30}$/i;
const STEPS = /^(?:the\s+)?(?:method|steps?|directions?|instructions?|preparation|pr[ée]paration|r[ée]alisation|[ée]tapes?|how to make.{0,20}|recette)\s*:?$/i;
const NUMBERED = /^(?:step\s*|étape\s*)?\d{1,2}\s*[.):]\s*\D/i;

/** Letters that text readers confuse with the number 1, only where a number has to be. */
const mend = (t: string) => t
  .replace(new RegExp(`^[lI|]\\s*(?=${UNIT}(?![\\p{L}]))`, 'iu'), '1 ')
  // "1 l stock" is often read as "1 1 stock".
  .replace(/^(\d+)\s+[1I|]\s+(?=\p{L}{3})/u, '$1 l ')
  .replace(/^[lI|]\s*\/\s*(\d)/, '1/$1').replace(/\d[oO]+(?=\d|\s?(?:g|ml|°))/g, (n) => n.replace(/[oO]/g, '0')).replace(/(\d)\s*°\s*[Cc]\b/g, '$1 °C').replace(/[“”„]/g, '"').trim();

export interface Scan { draft: Draft; hasIngredients: boolean; hasSteps: boolean }

export function draftFromText(text: string, known: Ingredient[] = []): Draft { return scanText(text, known).draft; }

export function scanText(text: string, known: Ingredient[] = []): Scan {
  const isKnown = (name: string) => !!matchIngredient(known, name);
  const looksIngredient = (t: string) => {
    if (t.length > 80 || NUMBERED.test(t) || minutesIn(t) !== undefined) return false;
    if (startsWithUnit.test(t)) return true;
    const p = parseLine(t);
    return !!p && ((p.qty > 0 && p.name.split(' ').length <= 5) || (p.qty === 0 && isKnown(p.name)));
  };

  // Captions put everything on one line: "200g pasta • 3 cloves garlic • basil. Fry the garlic..."
  const split = (row: string): string[] => {
    const plain = row.replace(/(?:^|\s)#[\p{L}\d_]+/gu, ' ').replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '•').replace(/\s+/g, ' ').trim();
    // Printed steps keep their sentences together. Only a caption, with its emoji and bullets, is taken apart.
    const caption = !NUMBERED.test(plain) && /[•·●▪◦|✓]/.test(plain);
    const sentences = caption ? plain.split(/(?<=[.!?])\s+(?=[\p{Lu}\d])/u) : [plain];
    return sentences.flatMap((s) => {
      const strong = s.split(/\s*[•·●▪◦|✓]\s*|\s+[-–—]\s+(?=\d)/).filter(Boolean);
      const parts = strong.flatMap((x) => {
        const commas = x.split(/\s*,\s*(?![^(]*\))/);
        return commas.length >= 3 && commas.filter(looksIngredient).length >= commas.length * 0.6 ? commas : [x];
      });
      // "Lemon chicken! Ingredients: 400 g chicken" keeps the heading on its own row.
      return parts.flatMap((x) => { const m = /^(ingr[ée]dients?|method|steps?|instructions?|pr[ée]paration)\s*:\s*(.+)$/i.exec(x); return m ? [m[1]!, ...m[2]!.split(/\s*,\s*/)] : [x]; });
    });
  };

  const rows: string[] = [];
  for (const raw of text.split('\n')) {
    if (isNoise(raw)) continue;
    for (const piece of split(raw)) {
      const t = mend(piece.replace(/^[\s\-–—•*·▢☐□○]+/, ''));
      if (isNoise(t) || PLUGS.test(t)) continue;
      // An amount on its own belongs to the name after it.
      if (rows.length && amountOnly.test(rows.at(-1)!) && !/^\d/.test(t)) rows[rows.length - 1] += ` ${t}`;
      else rows.push(t);
    }
  }

  const headed = rows.some((r) => INGREDIENTS.test(r)) || rows.some((r) => STEPS.test(r));
  const serves = /(?:serves|servings?|makes|yields?|pour|portions?)\s*:?\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:servings|serves|people|persons?|personnes|pers\b|portions)/i.exec(text);
  const total = /(?:total|ready in|time|temps|dur[ée]e)[^\n\d]{0,20}([^\n]{1,30})/i.exec(text);
  const isMeta = (r: string) => r.length < 60
    && /^(?:serves|servings?|makes|yields?|pour \d|portions?|(?:(?:prep|cook|total)\w*(?:\s+time|\s*:)|ready in|time|temps|dur[ée]e|cuisson\s*:|repos\s*:).{0,20}\d|\d{1,2}\s*(?:servings|people|personnes|pers\b|portions)|\d+\s*(?:min|minutes?)$)/i.test(r);

  let title = '';
  const ing: string[] = [];
  const steps: string[] = [];
  let part: 'none' | 'ing' | 'steps' = 'none';
  let lastWas: 'none' | 'ing' | 'steps' = 'none';
  for (const r of rows) {
    if (INGREDIENTS.test(r)) { part = 'ing'; continue; }
    if (STEPS.test(r)) { part = 'steps'; continue; }
    if (isMeta(r)) continue;
    const ingredient = looksIngredient(r);
    const stepLike = NUMBERED.test(r) || VERBS.test(r) || (!ingredient && r.split(' ').length >= 7);
    if (part === 'none' && !title && !ingredient && !NUMBERED.test(r) && !(VERBS.test(r) && r.split(' ').length > 5)) { title = r; continue; }
    // "For the sauce:" splits a list, it isn't in it.
    if (/:$/.test(r) && !/\d/.test(r) && r.length < 40) continue;

    const to = part === 'steps' ? 'steps' : part === 'ing' ? (stepLike && !ingredient && (NUMBERED.test(r) || VERBS.test(r)) ? 'steps' : 'ing') : ingredient ? 'ing' : lastWas === 'ing' && !stepLike && /^\p{Ll}/u.test(r) && r.split(' ').length <= 4 ? 'ing' : stepLike || steps.length ? 'steps' : headed ? 'none' : ing.length ? 'steps' : 'none';
    if (to === 'ing') {
      const last = ing.at(-1);
      // "2 onions," then "finely chopped" on the next line is one ingredient.
      if (last && !/\d/.test(r) && /^\p{Ll}/u.test(r) && !isKnown(parseLine(r)?.name ?? '')) ing[ing.length - 1] = `${last}${/[,-]$/.test(last) ? '' : ','} ${r}`;
      else ing.push(r);
      lastWas = 'ing';
    } else if (to === 'steps') {
      const last = steps.at(-1);
      // Printed lines wrap. A new step starts after a full stop, at a number, or at a verb with a capital.
      const goesOn = last && !NUMBERED.test(r) && !/[.!?:]$/.test(last) && !(VERBS.test(r) && /^\p{Lu}/u.test(r));
      if (goesOn) steps[steps.length - 1] = `${last.replace(/(\p{L})-$/u, '$1')}${/\p{L}-$/u.test(last) && /^\p{Ll}/u.test(r) ? '' : ' '}${r}`;
      else steps.push(r);
      lastWas = 'steps';
    }
  }

  const tidy = steps.flatMap((s) => (s.length > 220 ? s.split(/(?<=[.!?])\s+(?=\p{Lu})/u) : [s])).map((s) => s.trim()).filter((s) => s.length > 3);
  const lettered = title.replace(/^#+\s*/, '').replace(/[•\s]+$/, '').replace(/^[•\s]+/, '');
  const shouting = lettered === lettered.toUpperCase();
  return {
    draft: {
      ...emptyDraft, title: (shouting ? lettered.charAt(0) + lettered.slice(1).toLowerCase() : lettered).slice(0, 100),
      ingredients: [...new Set(ing)].join('\n'), steps: tidy.join('\n'),
      servings: serves?.[1] ?? serves?.[2] ?? '2', minutes: String((total && minutesIn(total[1]!)) ?? ''),
    },
    hasIngredients: ing.length > 0, hasSteps: tidy.length > 0,
  };
}

/** The same words stay on screen for many frames, read slightly differently each time. Keeps the best reading of each. */
export function mergeFrames(frames: string[][]): string[] {
  const kept: { text: string; words: Set<string> }[] = [];
  for (const row of frames.flat()) {
    if (isNoise(row)) continue;
    const words = new Set(normalize(row).split(/[^\p{L}\d]+/u).filter(Boolean));
    if (!words.size) continue;
    const twin = kept.find((k) => {
      const shared = [...words].filter((w) => k.words.has(w)).length;
      return shared / Math.min(words.size, k.words.size) >= 0.75 && [...words, ...k.words].every((w) => !/^\d/.test(w) || (words.has(w) && k.words.has(w)));
    });
    if (!twin) kept.push({ text: row, words });
    else if (row.length > twin.text.length) { twin.text = row; twin.words = words; }
  }
  return kept.map((k) => k.text);
}
