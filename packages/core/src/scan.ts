import { digits, emptyDraft, hintedTraits, joinWrapped, matchIngredient, minutesIn, parseLine, type Draft } from './import.ts';
import { ASIDE, isTool, neatSections, sectionName, sortIngredients, splitAmounts, withoutPraise } from './lines.ts';
import { normalize, splitPair } from './names.ts';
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
const PLUGS = /^(?:(?:so|super|very|trop|must)\s+)?(?:easy|good|yum+y?|delicious|tasty|healthy|fresh|try(?: this| it)?|have|bon|facile|new|viral|quick (?:&|and) easy|high protein|low carb|recipe below|full recipe.{0,20}|swipe.{0,20}|watch.{0,30}|sound on)\s*[!.]*$|\b(link in (my )?bio|lien en bio|save this|enregistre[zr]?.{0,20}recette|follow (me|for)|abonne[- ]|tag (a|someone)|double tap|comment ["“”']?\w+["“”']? (and|for|below)|dis[- ]moi en commentaire|bon app[ée]tit|enjoy!*$)/i;

const isNoise = (row: string) => {
  const t = row.trim();
  return t.replace(/[^\p{L}\d¼½¾⅓⅔⅛]/gu, '').length < 2 || NOISE.some((re) => re.test(t));
};

const UNIT = '(?:kg|g|gr|grams?|grammes?|ml|cl|dl|l|lit(?:er|re)s?|cups?|tasses?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|cloves?|gousses?|cans?|tins?|bo[iî]tes?|slices?|tranches?|handfuls?|poign[ée]es?|pinch(?:es)?|pinc[ée]es?|pints?|quarts?|fl\\.? ?oz|sticks?|bunch|bouquets?|c\\.? ?[àa] ?\\.?[sc]\\.?|cuill[èe]res? [àa] (?:soupe|caf[ée]))';
const QTY = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])';
const startsWithUnit = new RegExp(`^${QTY}\\s*(?:(?:-|–|to|à)\\s*${QTY}\\s*)?${UNIT}(?![\\p{L}])`, 'iu');
const amountOnly = new RegExp(`^${QTY}\\s*${UNIT}?\\.?$`, 'iu');
/** "½ cup" and nothing else, and "½ cup vanilla yogurt". */
export const AMOUNT_ONLY = new RegExp(`^\\W{0,2}${QTY}\\s*${UNIT}?\\.?$`, 'iu');
export const AMOUNT_FIRST = new RegExp(`^${QTY}\\s*(?:(?:-|–|to|à)\\s*${QTY}\\s*)?${UNIT}(?![\\p{L}])\\.?\\s*\\S`, 'iu');
/** "Butter – 3 tbsp" says the same as "3 tbsp butter". */
const amountLast = new RegExp(`^(\\p{L}[^\\d:;.!?]{1,48}?)\\s*(?:[-–—:=…]+|\\.{2,})\\s*(${QTY}(?:\\s*(?:-|–|to|à)\\s*\\d+)?\\s*(?:${UNIT}(?![\\p{L}]))?)\\.?\\s*(\\([^)]*\\)|,.*)?$`, 'iu');
const amountEnds = new RegExp(`^(\\p{L}[^\\d:;.!?,]{1,40}?)\\s+(${QTY}\\s*${UNIT}(?![\\p{L}]))$`, 'iu');
function amountFirst(t: string, isKnown: (name: string) => boolean): string {
  const m = amountLast.exec(t);
  if (m && (new RegExp(UNIT, 'iu').test(m[2]!.replace(/[\d\s.,/–-]/g, '')) || isKnown(m[1]!)) && !isMeta(t) && !VERBS.test(t)) return `${m[2]!.trim()} ${m[1]!.trim()}${m[3] ? ` ${m[3].trim()}` : ''}`.replace(/\s+,/g, ',');
  const e = amountEnds.exec(t);
  return e && isKnown(e[1]!) ? `${e[2]!.trim()} ${e[1]!.trim()}` : t;
}
export const VERBS = new RegExp(`^(?:${[
  'pulse', 'blitz', 'process', 'prepare', 'allow', 'store', 'dust', 'chill', 'freeze', 'refrigerate', 'arrange', 'assemble', 'spoon', 'scoop', 'repeat', 'use', 'keep', 'make', 'start', 'set',
  'add', 'bake', 'beat', 'blend', 'boil', 'bring', 'brown', 'brush', 'chop', 'coat', 'combine', 'cook', 'cool', 'cover', 'crack', 'cut', 'dice', 'drain', 'drizzle', 'dry', 'fill', 'flip', 'fold', 'fry', 'garnish', 'grate', 'grill', 'heat', 'knead', 'layer', 'leave', 'let', 'marinate', 'mash', 'meanwhile', 'melt', 'mince', 'mix', 'peel', 'place', 'pour', 'preheat', 'press', 'put', 'reduce', 'remove', 'rest', 'rinse', 'roast', 'roll', 'saut[ée]', 'season', 'sear', 'serve', 'shape', 'simmer', 'slice', 'soak', 'spread', 'sprinkle', 'squeeze', 'stir', 'strain', 'take', 'then', 'top', 'toss', 'transfer', 'turn', 'warm', 'wash', 'whisk', 'in a', 'once', 'when',
  'ajoute[zr]?', 'assaisonne[zr]?', 'bat(?:s|tez|tre)', 'chauffe[zr]?', 'coupe[zr]?', 'couvr(?:e|ez|ir)', 'cui(?:s|sez|re)', 'dans', 'dispose[zr]?', 'égoutte[zr]?', 'égrène[zr]?', 'enfourne[zr]?', 'épluche[zr]?', 'étale[zr]?', 'fai(?:s|tes|re)', 'fond(?:s|ez|re)', 'forme[zr]?', 'garni(?:s|ssez|r)', 'incorpore[zr]?', 'laisse[zr]?', 'lave[zr]?', 'mélange[zr]?', 'met(?:s|tez|tre)', 'mixe[zr]?', 'porte[zr]?', 'pétri(?:s|ssez|r)', 'préchauffe[zr]?', 'prépare[zr]?', 'râpe[zr]?', 'réserve[zr]?', 'rince[zr]?', 'sale[zr]?', 'serve[zr]?', 'servir', 'verse[zr]?', 'puis', 'pendant',
].join('|')})(?![\\p{L}-])`, 'iu');

export const INGREDIENTS = /^(?:the\s+|les\s+)?(?:ingr[ée]d[il1]ents?|you(?:['’]ll| will)? need|what you(?:['’]ll)? need|il (?:vous |te )?faut)\b[^\n]{0,30}$|^(?:المكونات|المقادير|مكونات|مقادير)[^\n\d]{0,30}$/i;
export const STEPS = /^(?:the\s+)?(?:method|steps?|directions?|instructions?|preparation|pr[ée]paration|r[ée]alisation|[ée]tapes?|how to make.{0,20}|recette|(?:طريقة|خطوات) (?:التحضير|العمل|الإعداد|الطبخ)|الطريقة|التحضير|الخطوات)\s*:?$/i;
export const NUMBERED = /^(?:step\s*|étape\s*)?\d{1,2}\s*[.):]\s*\D/i;

/** Letters that text readers confuse with the number 1, only where a number has to be. */
const mend = (t: string) => t
  .replace(new RegExp(`^[lI|]\\s*(?=${UNIT}(?![\\p{L}]))`, 'iu'), '1 ')
  // "1 1 cup" and "1 l cup": the 1 was read twice.
  .replace(new RegExp(`^(\\d)\\s+[1lI|]\\s+(?=${UNIT}\\s+\\p{L})`, 'iu'), '$1 ')
  .replace(new RegExp(`^(${QTY})-(?=${UNIT}\\s)`, 'iu'), '$1 ')
  // "1 l stock" is often read as "1 1 stock".
  .replace(/^(\d+)\s+[1I|]\s+(?=\p{L}{3})/u, '$1 l ')
  .replace(/^[lI|]\s*\/\s*(\d)/, '1/$1').replace(/\d[oO]+(?=\d|\s?(?:g|ml|°))/g, (n) => n.replace(/[oO]/g, '0')).replace(/(\d)\s*°\s*[Cc]\b/g, '$1 °C').replace(/[“”„]/g, '"').trim();

/** Starts a row that is certainly the name of a recipe. See layout.ts. */
const MARK = '§ ';
/** Work it out, or take the person's word for how many recipes there are. */
export type HowMany = 'auto' | 'one' | 'several';

export interface Scan {
  draft: Draft;
  hasIngredients: boolean;
  hasSteps: boolean;
  /** The source gave only a list, so "Mix everything together." was filled in. */
  guessed?: boolean;
}

export function draftFromText(text: string, known: Ingredient[] = []): Draft { return scanText(text, known).draft; }

export function scanText(text: string, known: Ingredient[] = []): Scan {
  const tools = toolsFor(known);
  return scanRows(cleanRows(text, tools), tools, text);
}

/** "3 sauces for pasta", "Pasta 3 ways", "Deux façons de cuire le riz": the rest is a collection. */
const SERIES = /\b(?:[2-9]|1\d|two|three|four|five|six|seven|eight|ten|deux|trois|quatre|cinq|six|sept|huit|dix)\s+(?:[\p{L}’'-]+\s+){0,3}(?:sauces|ways|recipes|methods|dips|dressings|marinades|ideas|pastas|meals|dinners|lunches|breakfasts|salads|soups|snacks|desserts|variations|versions|techniques|fa[çc]ons|recettes|m[ée]thodes|id[ée]es|salades|soupes|vinaigrettes)\b/iu;

/** "Pinch of mint", "a handful of spinach". */
const PINCH = /^(?:an?\s+|une?\s+)?(?:pinch|handful|splash|dash|drizzle|pinc[ée]e|poign[ée]e|filet)\s+(?:of|de|d['’])\s*\p{L}/iu;

interface Tools {
  known: Ingredient[];
  isKnown(name: string): boolean;
  looksIngredient(t: string): boolean;
  /** Has to be heated first, so it can't just be stirred into a sauce. */
  cooks(name: string, salad?: boolean): boolean;
}
/** Fine in a salad as they are, or ready from a can. */
const READY = new Set(['tuna', 'smoked_salmon', 'mayonnaise']);
const EATEN_RAW = new Set(['onion', 'mushroom', 'cream', 'milk', 'chickpeas', 'beans', 'white_beans']);
const RAW = new Set(['onion', 'canned_tomatoes', 'tomato_paste', 'stock', 'flour', 'cornstarch', 'butter', 'cream', 'milk', 'mushroom', 'potato', 'eggplant', 'chickpeas', 'lentils', 'beans', 'rice', 'pasta', 'noodles', 'sweet_potato', 'pumpkin', 'okra', 'brown_lentils', 'fava_beans', 'quinoa', 'couscous', 'bulgur', 'cauliflower', 'broccoli', 'green_beans', 'yeast', 'halloumi']);
function toolsFor(known: Ingredient[]): Tools {
  const isKnown = (name: string) => !!matchIngredient(known, name);
  const looksIngredient = (t: string) => {
    if (t.length > 80 || NUMBERED.test(t) || isTool(t) || minutesIn(t) !== undefined || SERIES.test(t)) return false;
    if (startsWithUnit.test(t) || PINCH.test(t)) return true;
    const p = parseLine(t);
    return !!p && ((p.qty > 0 && p.name.split(' ').length <= 5) || (p.qty === 0 && isKnown(p.name)));
  };

  const cooks = (name: string, salad = false) => { const i = matchIngredient(known, name); if ((i && READY.has(i.id)) || (!i && /\b(?:mayo|smoked|canned|tinned)\b/i.test(name))) return false; return i ? (RAW.has(i.id) && !(salad && EATEN_RAW.has(i.id))) || i.traits.some((t) => ['meat', 'fish', 'shellfish', 'egg'].includes(t)) : hintedTraits(name).some((t) => ['meat', 'pork', 'fish', 'shellfish'].includes(t)); };
  return { known, isKnown, looksIngredient, cooks };
}

/** Lines worth reading, without the phone's own buttons and the account's name. */
function cleanRows(text: string, { known, isKnown, looksIngredient }: Tools): string[] {
  // Captions put everything on one line: "200g pasta • 3 cloves garlic • basil. Fry the garlic..."
  const split = (row: string): string[] => {
    const plain = row.replace(/(?:^|\s)#[\p{L}\d_]+/gu, ' ').replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '•').replace(/\s+/g, ' ').trim();
    // Printed steps keep their sentences together. Only a caption, with its emoji and bullets, is taken apart.
    const caption = !NUMBERED.test(plain) && /[•·●▪◦|✓]/.test(plain);
    const sentences = caption ? plain.split(/(?<=[.!?])\s+(?=[\p{Lu}\d])/u) : [plain];
    return sentences.flatMap((s) => {
      const strong = s.split(/\s*[•·●▪◦|✓]\s*/).map((x) => amountFirst(x.replace(/^[\s\-–—*]+/, ''), isKnown)).flatMap((x) => x.split(/\s+[-–—]\s+(?=\d)/)).filter(Boolean);
      const parts = strong.flatMap((x) => {
        if (/^[^:]{3,50}:\s*\S/.test(x) || NUMBERED.test(x) || VERBS.test(x)) return [x];
        const commas = x.split(/\s*,\s*(?![^(]*\))/);
        return commas.length >= 3 && commas.filter(looksIngredient).length >= commas.length * 0.6 ? commas : [x];
      });
      // "Lemon chicken! Ingredients: 400 g chicken" keeps the heading on its own row.
      return parts.flatMap((x) => {
        // "Tahini sauce: 100 g tahini, 1 lemon, water" is a name and its list.
        const named = /^([^:]{3,50}):\s*(.+)$/.exec(x);
        const listed = named ? named[2]!.replace(/\.$/, '').split(/\s*(?:,|\band\b|\bet\b)\s*/).filter(Boolean) : [];
        if (named && listed.length >= 2 && !INGREDIENTS.test(named[1]!) && !STEPS.test(named[1]!) && listed.filter(looksIngredient).length >= listed.length * 0.6) return [`${named[1]!}:`, ...listed];
        if (!/^(?:ingr[ée]dients?|method|steps?|instructions?|pr[ée]paration)\s*:/i.test(x) && named) {
          const commas = x.split(/\s*,\s*(?![^(]*\))/);
          if (commas.length >= 3 && commas.filter(looksIngredient).length >= commas.length * 0.6) return commas;
        }
        const m = /^(ingr[ée]dients?|method|steps?|instructions?|pr[ée]paration)\s*:\s*(.+)$/i.exec(x); return m ? [m[1]!, ...m[2]!.split(/\s*,\s*/)] : [x];
      });
    });
  };

  let rows: string[] = [];
  // An emoji number starts an item: "1️⃣ Tahini sauce".
  for (const raw of digits(text).replace(/(\d)\ufe0f?\u20e3\s*/gu, '\n$1. ').split('\n')) {
    if (raw.startsWith(MARK)) { rows.push(raw.trim()); continue; }
    // "PERFECT FOR LUNCH, PARTIES & ON-THE-GO!"
    if (isNoise(raw) || (/!\W*$/.test(raw) && !/\d/.test(raw) && raw === raw.toUpperCase() && raw.trim().split(/\s+/).length >= 3 && !VERBS.test(raw))) continue;
    for (const piece of split(raw).flatMap(splitPair).flatMap((x) => splitAmounts(x, known))) {
      const t = mend(piece.replace(/^[\s\-–—•*·▢☐□○]+/, ''));
      if (isNoise(t) || PLUGS.test(t)) continue;
      // An amount on its own belongs to the name after it.
      if (rows.length && amountOnly.test(rows.at(-1)!) && !/^\d/.test(t)) rows[rows.length - 1] += ` ${t}`;
      // A badge on the picture, such as "FAN FAVORITE!".
      else if (rows.length && /!$/.test(t) && !/\d/.test(t) && t.split(' ').length <= 4 && !isKnown(t.replace(/!+$/, ''))) continue;
      else rows.push(t);
    }
  }

  // Instagram starts a caption with the account's name, which often stands alone above it too.
  const handle = /^[a-z][a-z\d._]{2,28}[a-z\d_]$/;
  const alone = rows.slice(0, 5).filter((r) => handle.test(r) && !isKnown(r));
  const account = alone.find((r) => /[._]/.test(r) || rows.some((x) => x.startsWith(`${r} `))) ?? /^([a-z][a-z\d]*[._][a-z\d._]+)\s+\S/.exec(rows[0] ?? '')?.[1];
  if (account) rows = rows.filter((r) => r !== account).map((r) => (r.startsWith(`${account} `) ? r.slice(account.length + 1) : r));

  return joinWrapped(rows, known);
}

/** Labels in capitals read better as words. */
const quiet = (t: string) => (/\p{Lu}{3}/u.test(t) && t === t.toUpperCase() ? t.toLowerCase().replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : t);

const isMeta = (r: string) => r.length < 60
  && /^(?:serves|servings?|makes|yields?|pour \d|portions?|(?:(?:prep|cook|total)\w*(?:\s+time|\s*:)|ready in|time|temps|dur[ée]e|cuisson\s*:|repos\s*:).{0,20}\d|\d{1,2}\s*(?:servings|people|personnes|pers\b|portions)|\d+\s*(?:min|minutes?)$)/i.test(r);

/** Starts with something to do. */
const stepFirst = (r: string) => NUMBERED.test(r) || VERBS.test(r) || stepStart.test(r);
const stepStart = /^(?:using|with|on|over|under|after|before|while|first|next|finally|working|gently|slowly|carefully|finely|thinly|roughly|avec|sur|après|avant|d['’]abord|و?[أا](?:ضف|خلط|طبخ|غسل|سلق|سكب))(?!\p{L})/iu;

function scanRows(rows: string[], { isKnown, looksIngredient, known }: Tools, text: string): Scan {
  const headed = rows.some((r) => INGREDIENTS.test(r)) || rows.some((r) => STEPS.test(r));
  const serves = /(?:serves|servings?|makes|yields?|pour|portions?|تكفي(?: لـ?)?)\s*:?\s*(\d{1,2})\b|\b(\d{1,2})[ \t]*(?:servings|serves|people|persons?|personnes|pers\b|portions)/i.exec(text);
  const total = /(?:total|ready in|time|temps|dur[ée]e)[^\n\d]{0,20}([^\n]{1,30})/i.exec(text);

  let title = '';
  const ing: string[] = [];
  const steps: string[] = [];
  const tips: string[] = [];
  type Part = 'none' | 'ing' | 'steps' | 'tips' | 'aside';
  let part = 'none' as Part;
  let before = 'none' as Part;
  let lastWas: 'none' | 'ing' | 'steps' = 'none';
  for (const [i, r] of rows.entries()) {
    if (r.startsWith(MARK)) { if (!title) title = r.slice(2); continue; }
    if (/^End of tips:$/.test(r)) { part = before; continue; }
    if (TIPS.test(r)) { before = part; part = 'tips'; continue; }
    // The description, what you need to cook with, and the like, up to the next heading.
    if (ASIDE.test(r) && part !== 'steps') { if (part !== 'aside') before = part; part = 'aside'; continue; }
    if (INGREDIENTS.test(r)) { part = 'ing'; const name = sectionName(r); if (name) ing.push(`${name}:`); continue; }
    if (STEPS.test(r)) { part = 'steps'; continue; }
    if (part === 'tips') { if (!NUMBERED.test(r)) { tips.push(r); continue; } part = 'steps'; }
    if (part === 'aside') {
      if (!NUMBERED.test(r) && !AMOUNT_FIRST.test(r) && !(sectionName(r) && looksIngredient(rows[i + 1] ?? '')) && !(VERBS.test(r) && r.split(' ').length > 3 && !rows.slice(i).some((x) => STEPS.test(x)))) continue;
      part = before;
    }
    if (isMeta(r)) continue;
    // "1 mixing bowl" isn't eaten. In the steps it can be the end of a sentence.
    if (part !== 'steps' && lastWas !== 'steps' && isTool(r)) continue;
    // "Rice" right above "Ingredients" is the name of the dish.
    const heads = part === 'none' && !title && !/\d/.test(r) && !!rows[i + 1] && (INGREDIENTS.test(rows[i + 1]!) || isMeta(rows[i + 1]!));
    const ingredient = !heads && looksIngredient(r);
    const stepLike = NUMBERED.test(r) || VERBS.test(r) || (!ingredient && r.split(' ').length >= 7);
    if (part === 'none' && !title && !ingredient && !NUMBERED.test(r) && !(VERBS.test(r) && r.split(' ').length > 5)) { title = r; continue; }
    // A slogan over the name ("Simple & fresh") gives way to the line that names a dish.
    if (part === 'none' && title && !ing.length && !steps.length && !ingredient && !NUMBERED.test(r) && r.split(' ').length <= 6 && !/[.:,]$/.test(r) && DISH.test(r) && !DISH.test(title) && title.split(' ').length <= 4 && !isKnown(title) && !COMPONENT.test(r)) { title = r; continue; }
    // "For the sauce:" starts a part of the list or of the steps.
    const colon = /:$/.test(r) && !/\d/.test(unnumbered(r)) && r.length < 40;
    if (title && (colon || (COMPONENT.test(r) && (part !== 'steps' || (/^\p{Lu}/u.test(r) && /[.!?:]$/.test(steps.at(-1) ?? '.')))))) {
      const name = sectionName(r);
      if (name) (part === 'steps' || (part === 'none' && lastWas !== 'none' && !looksIngredient(rows[i + 1] ?? '')) ? steps : ing).push(`${name}:`);
      continue;
    }
    if (colon) continue;
    // A sentence over the list tells about the dish. An action stays, in case the steps come first.
    if (part === 'none' && title && !ing.length && !steps.length && !ingredient && !stepFirst(r) && rows.slice(i + 1).some((x) => INGREDIENTS.test(x) || looksIngredient(x))) continue;

    const to = part === 'steps' ? 'steps' : part === 'ing' ? (!ingredient && (NUMBERED.test(r) || VERBS.test(r) || isSentence(r) || (lastWas === 'steps' && /^[\p{Ll}(]/u.test(r))) ? 'steps' : 'ing') : ingredient ? 'ing' : lastWas === 'ing' && !stepLike && /^[\p{Ll}(]/u.test(r) && r.split(' ').length <= 4 ? 'ing' : stepLike || steps.length ? 'steps' : headed ? 'none' : ing.length ? 'steps' : 'none';
    if (to === 'ing') {
      const last = ing.at(-1)?.endsWith(':') ? undefined : ing.at(-1);
      // "2 onions," then "finely chopped" on the next line is one ingredient.
      if (last && !/\d/.test(r) && /^[\p{Ll}(]/u.test(r) && r.split(' ').length <= 5 && !isKnown(parseLine(r)?.name ?? '')) ing[ing.length - 1] = `${last}${/[,-]$/.test(last) || r.startsWith('(') ? '' : ','} ${r}`;
      else ing.push(quiet(PINCH.test(r) ? r.replace(/^(?:an?\s+|une?\s+)?/i, '1 ') : r));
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

  const tidy = steps.flatMap((s) => (s.length > 220 ? s.split(/(?<=[.!?])\s+(?=\p{Lu})/u) : [s])).map((s) => s.trim()).filter((s) => s.length > 3 && normalize(s) !== normalize(title));
  const clean = neatSections(withoutPraise(tidy));
  const did = clean.filter((s) => !s.endsWith(':')).length;
  // Advice isn't something to do in order, so it closes the recipe.
  if (tips.length) clean.push(`Tips: ${tips.map((t) => t.replace(/[,;\s]+$/, '').replace(/([^.!?])$/, '$1.')).join(' ')}`.slice(0, 600));
  const lettered = title.replace(/^#+\s*/, '').replace(/[•\s]+$/, '').replace(/^[•\s]+/, '');
  const shouting = lettered === lettered.toUpperCase();
  const list = sortIngredients(neatSections(ing.map((l) => l.replace(/(\p{L}{3})[.,;]+$/u, '$1'))), known);
  const lines = neatSections(list.lines);
  return {
    draft: {
      ...emptyDraft, title: (shouting ? lettered.charAt(0) + lettered.slice(1).toLowerCase() : lettered).slice(0, 100),
      ingredients: lines.join('\n'), steps: clean.join('\n'), ...(list.water.length ? { water: list.water.join('\n') } : {}),
      servings: serves?.[1] ?? serves?.[2] ?? '2', minutes: String((total && minutesIn(total[1]!)) ?? ''),
    },
    hasIngredients: lines.length > 0, hasSteps: did > 0,
  };
}

export const TIPS = /^\W*(?:pro\s+|chef['’]?s\s+)?(?:tips?|notes?|astuces?|conseils?)\s*:?\W*$/i;
/** Too long for the name of a food. */
const isSentence = (r: string) => r.split(' ').length >= 7 || (r.split(' ').length >= 5 && /[.!]$/.test(r));
export const isPartName = (t: string) => COMPONENT.test(t) || INGREDIENTS.test(t) || STEPS.test(t) || TIPS.test(t);

/** "Method 2: one pot", "Sauce 1 - Garlic". */
const LABEL = /^(?:\W*)(recipe|method|way|option|version|variation|technique|sauce|dip|dressing|marinade|pasta|recette|m[ée]thode|fa[çc]on)\s*(?:n[°o]\s*)?(\d{1,2}|[a-e])\b\s*[:.)–—-]*\s*(.*)$/i;
/** Parts of one dish. These never start a recipe of their own. */
export const COMPONENT = /^(?:(?:for|pour)\s+(?:the|la|le|les|l['’])\b.*|(?:the\s+|la\s+|le\s+)?(?:sauce|dressing|marinade|dough|batter|filling|salad|fruits?|toppings?|garnish|crust|base|glaze|icing|frosting|spices?|vegetables?|to serve|assembly|notes?|tips?|p[âa]te|garniture|vinaigrette|farce|gla[çc]age|montage|astuces?|meat|protein|meatballs?|patt(?:y|ies)|coating|breading|rub|for serving|viande|accompagnements?))\s*:?$|^(?:(?:ال)?(?:صلصة|صوص|لحم|تتبيلة|حشوة|عجينة|إضافات|تزيين|تقديم)|لل\p{L}{3,}|(?:مكونات|مقادير) (?:ال|لل)\p{L}+)\s*:?$/iu;
const DISH = /\b(?:sauce|dip|dressing|vinaigrette|marinade|pesto|salsa|aioli|mayo|mayonnaise|hummus|houmous|guacamole|chutney|gravy|butter|spread|pasta|spaghetti|penne|salad|soup|curry|stew|rice|noodles|omelette|pancakes?|toast|sandwich|wraps?|bowl|smoothie|cake|cookies|brownies|muffins|bread|salade|soupe|tartinade|riz|p[âa]tes|g[âa]teau)\b/i;
const MIXED = /\b(?:pico de gallo|relish|tzatziki|sauce|dip|dressing|vinaigrette|marinade|pesto|salsa|aioli|mayo|mayonnaise|hummus|houmous|guacamole|chutney|spread|tartinade)\b/i;
const SALAD = /\b(?:salad|salade|(?:cole)?slaw|tabbouleh|taboul[ée]|bowl|parfait)\b/i;
const unnumbered = (r: string) => r.replace(/^\W*\d{1,2}(?:\s*[.):\u20e3–-]+\s*|\s+(?=\p{Lu}))/u, '').replace(/\s*:$/, '').trim();

/**
 * Finds every recipe in a text: "3 sauces", "pasta two ways", a cookbook page with two dishes. One recipe gives one result.
 * A new recipe starts at a name that is followed by its own ingredients, once the one before is finished.
 */
export function scanRecipes(source: string, known: Ingredient[] = [], how: HowMany = 'auto'): Scan[] {
  const tools = toolsFor(known);
  const text = how === 'several' ? markParagraphs(source, tools) : source;
  const { looksIngredient } = tools;
  const rows = cleanRows(text, tools);
  const single = (): Scan[] => {
    const one = scanRows(rows, tools, text);
    // A salad or a dip that comes as a list only: there is just one thing to do with it.
    const { title, ingredients } = one.draft;
    if (one.hasSteps || !one.hasIngredients || !(MIXED.test(title) || SALAD.test(title)) || ingredients.split('\n').some((l) => tools.cooks(parseLine(l)?.name ?? l, true))) return [one];
    return [{ ...one, draft: { ...one.draft, steps: 'Mix everything together.' }, hasSteps: true, guessed: true }];
  };
  if (how === 'one') return single();
  const isStep = (r: string) => (NUMBERED.test(r) ? VERBS.test(unnumbered(r)) || unnumbered(r).split(' ').length >= 7 : VERBS.test(r) || (!looksIngredient(r) && r.split(' ').length >= 7));
  const series = rows.slice(0, 4).some((r) => r.length < 90 && SERIES.test(r));
  const labels = rows.map((r) => (r.length < 90 && !SERIES.test(r) ? LABEL.exec(r) : null));
  const labelled = new Set(labels.flatMap((l) => (l ? [l[2]!.toLowerCase()] : []))).size >= 2;

  const nameAt = (i: number): boolean => {
    const r = rows[i]!;
    const t = unnumbered(r);
    return t.length >= 3 && t.length <= 70 && t.split(' ').length <= 9 && !/[.,;!?]$/.test(t.replace(/!$/, '')) && /^[\p{Lu}\d]/u.test(t) && !INGREDIENTS.test(t) && !STEPS.test(t) && !isMeta(t) && !COMPONENT.test(t) && !ASIDE.test(t) && (t !== r || !isTool(t))
      && !SERIES.test(r) && (!looksIngredient(t) || /^(?:\p{L}+ )?pesto$/iu.test(t)) && !isStep(t);
  };
  /** Its own list starts right after, give or take a serving size, a heading or a line of praise. */
  const listAfter = (i: number): boolean => {
    let skipped = 0;
    let count = 0;
    let amounts = 0;
    for (let j = i + 1; j < rows.length && j < i + 9; j += 1) {
      const r = rows[j]!;
      if (INGREDIENTS.test(r)) return true;
      if (looksIngredient(r)) { count += 1; if (/[\d¼½¾⅓⅔⅛]/.test(r)) amounts += 1; if (count >= 2 && amounts) return true; continue; }
      if (count || STEPS.test(r)) return false;
      if (isMeta(r) || COMPONENT.test(r)) continue;
      skipped += 1;
      if (skipped > 1 || VERBS.test(r)) return false;
    }
    return false;
  };

  interface Section { at: number; name: string; sure: boolean }
  const sections: Section[] = [];
  let state: 'none' | 'ing' | 'steps' = 'none';
  const marked = rows.filter((r) => r.startsWith(MARK)).length >= 2;
  rows.forEach((r, i) => {
    if (marked) { if (r.startsWith(MARK)) sections.push({ at: i, name: r.slice(2), sure: true }); return; }
    // Told that there are several, any name with something to buy under it starts the next one.
    if (how === 'several' && nameAt(i) && rows.slice(i + 1, i + 5).some((x) => INGREDIENTS.test(x) || looksIngredient(x))) {
      const last = sections.at(-1);
      // A slogan right above the name isn't a recipe.
      if (last && !rows.slice(last.at + 1, i).some((x) => looksIngredient(x) || isStep(x))) sections.pop();
      sections.push({ at: i, name: unnumbered(r), sure: true });
      return;
    }
    if (how === 'several' && sections.length && !labelled && !series) return;
    const label = labelled ? labels[i] : null;
    if (label) { sections.push({ at: i, name: label[3]!.replace(/\s*:$/, ''), sure: true }); state = 'none'; return; }
    // "3 ways to cook rice": numbered names that are followed by steps, not by a list.
    const byStep = series && unnumbered(r) !== r && !!rows[i + 1] && isStep(rows[i + 1]!);
    if (nameAt(i) && (byStep || listAfter(i))) {
      const t = unnumbered(r);
      // Between a list and its steps, a name is usually part of the same dish, or an ingredient without an amount.
      const marked = t !== r || DISH.test(t) || t === t.toUpperCase();
      if (state !== 'ing' || marked) { sections.push({ at: i, name: t, sure: state !== 'ing' }); state = 'none'; return; }
    }
    if (INGREDIENTS.test(r) || looksIngredient(r)) state = state === 'steps' && !INGREDIENTS.test(r) ? 'steps' : 'ing';
    else if (STEPS.test(r) || isStep(r)) state = 'steps';
  });
  if (sections.length < 2) return single();

  // What stands before the first name: a title for the whole page, and sometimes a list that every version shares.
  const intro = rows.slice(0, sections[0]!.at);
  const whole = intro.find((r) => !isMeta(r) && !looksIngredient(r) && !INGREDIENTS.test(r) && r.length < 70)?.replace(/[:.!\s]+$/, '') ?? '';
  /** What it is all about: "pasta" in "3 ways to cook pasta". */
  const base = whole.replace(SERIES, '').trim().replace(/^(?:to|for|of|with|de|d['’]|pour)\s*(?:(?:cook|make|prepare|cuire|faire|pr[ée]parer)\s+)?(?:les?\s+|la\s+|du\s+)?/i, '').trim();
  const listed = scanRows(['Title', ...intro.filter((r) => r !== whole)], tools, '').draft.ingredients;
  const shared = listed || (series && tools.isKnown(base) ? base : '');

  const read = (s: Section, end: number, own: string[] = []): Scan => {
    const label = labelled ? labels[s.at] : null;
    // A label's words can already be the first step: "Method 1: boil it in salted water for 10 minutes."
    const words = label && s.name && (isStep(s.name) || s.name.split(' ').length > 8);
    const number = label ? `${label[1]!.toLowerCase()} ${label[2]}` : '';
    const way = /\b(?:ways?|methods?|techniques?|versions?|variations?|fa[çc]ons?|m[ée]thodes?)\b/i.test(label?.[1] ?? whole);
    const topic = base || (series ? '' : whole);
    const title = words || !s.name ? (topic ? `${topic}, ${number}` : number) : way && topic && !normalize(s.name).includes(normalize(topic)) ? `${topic}, ${s.name.charAt(0).toLowerCase()}${s.name.slice(1)}` : s.name;
    const body = [...(words ? [s.name] : []), ...own, ...rows.slice(own.length ? end : s.at + 1, end)];
    const { draft } = scanRows(['Title', ...body], tools, body.join('\n'));
    const ingredients = draft.ingredients || shared;
    const loud = title === title.toUpperCase();
    // Only for things that are safe and right to stir together raw.
    const mix = !draft.steps && !!draft.ingredients && (MIXED.test(`${title} ${whole}`) || SALAD.test(`${title} ${whole}`)) && !draft.ingredients.split('\n').some((l) => tools.cooks(parseLine(l)?.name ?? l, SALAD.test(`${title} ${whole}`)));
    return {
      draft: { ...draft, title: (loud ? title.charAt(0) + title.slice(1).toLowerCase() : title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 100), ingredients, steps: mix ? 'Mix everything together.' : draft.steps },
      hasIngredients: !!ingredients, hasSteps: !!draft.steps, ...(mix ? { guessed: true } : {}),
    };
  };

  const out: Scan[] = [];
  for (let i = 0; i < sections.length;) {
    // Names that came before any steps, up to the next sure start, are either parts of one dish or a plain list of recipes.
    let j = i + 1;
    while (j < sections.length && !sections[j]!.sure) j += 1;
    const chain = sections.slice(i, j);
    const ends = chain.map((_, k) => chain[k + 1]?.at ?? sections[j]?.at ?? rows.length);
    const each = chain.map((s, k) => read(s, ends[k]!));
    const parts = chain.length > 1 && !series && each.slice(0, -1).every((e) => !e.hasSteps) && each.at(-1)!.hasSteps;
    if (parts) {
      const at = new Set(chain.slice(1).map((s) => s.at));
      const own = rows.slice(chain[0]!.at + 1, ends.at(-1)).map((r, k) => (at.has(chain[0]!.at + 1 + k) ? `${unnumbered(r)}:` : r));
      out.push(read(chain[0]!, ends.at(-1)!, own));
    } else out.push(...each);
    i = j;
  }
  // The same name twice is a recap, not another recipe.
  const names = new Set<string>();
  const good = out.filter(({ draft, hasIngredients, hasSteps }) => {
    const n = normalize(draft.title);
    if ((!hasIngredients && !hasSteps) || names.has(n)) return false;
    names.add(n);
    return true;
  });
  return good.length >= 2 ? good.slice(0, 20) : single();
}

/** For text someone laid out by hand: an empty line, then a name with its own list, starts a recipe. */
function markParagraphs(text: string, { looksIngredient }: Tools): string {
  if (text.includes(MARK)) return text;
  const parts = text.split(/\n[ \t]*\n+/).map((p) => p.trim()).filter(Boolean);
  const named = (p: string) => { const [a = '', ...rest] = p.split('\n'); return a.length <= 70 && !INGREDIENTS.test(a) && !STEPS.test(a) && !looksIngredient(a) && !NUMBERED.test(a) && (!VERBS.test(a) || (DISH.test(a) && a.split(' ').length <= 4)) && !isMeta(a) && !/[.,;]$/.test(a) ? rest : null; };
  const starts = parts.map((p, i) => { const rest = named(p); return !!rest && (rest.some((r) => looksIngredient(r.replace(/^[\s\-–—•*·]+/, '')) || INGREDIENTS.test(r)) || (!rest.length && INGREDIENTS.test(parts[i + 1]?.split('\n')[0] ?? ''))); });
  return starts.filter(Boolean).length < 2 ? text : parts.map((p, i) => (starts[i] ? MARK + unnumbered(p.split('\n')[0]!) + p.slice(p.split('\n')[0]!.length) : p)).join('\n');
}

interface Row { text: string; words: Set<string>; /** The recipe it stands under, in a picture with several. */ of?: string }
const rowOf = (text: string): Row => ({ text, words: new Set(normalize(text).split(/[^\p{L}\d]+/u).filter(Boolean)) });
/** The same line, allowing for a word read differently. Numbers have to agree. */
const alike = (a: Row, b: Row) => {
  const shared = [...a.words].filter((w) => b.words.has(w)).length;
  return shared / Math.min(a.words.size, b.words.size) >= 0.75 && [...a.words, ...b.words].every((w) => !/^\d/.test(w) || (a.words.has(w) && b.words.has(w)));
};

/** The same words stay on screen for many frames, read slightly differently each time. Keeps the best reading of each. */
export function mergeFrames(frames: string[][]): string[] {
  const kept: Row[] = [];
  for (const [text, of] of frames.flatMap((rows) => { let of = ''; return rows.map((r) => { if (r.startsWith(MARK)) of = normalize(r); return [r, of] as const; }); })) {
    if (isNoise(text)) continue;
    const row: Row = { ...rowOf(text), of };
    if (!row.words.size) continue;
    const twin = kept.find((k) => k.of === of && alike(row, k));
    if (!twin) { const last = kept.map((k) => k.of).lastIndexOf(of); if (of && last >= 0) kept.splice(last + 1, 0, row); else kept.push(row); }
    else if (text.length > twin.text.length) Object.assign(twin, row);
  }
  return kept.map((k) => k.text);
}

/** Screenshots of a long caption overlap where it was scrolled. Joins them there, so nothing is read twice. */
export function joinPages(pages: string[][]): string[] {
  let out: Row[] = [];
  for (const page of pages) {
    const next = page.filter((r) => !isNoise(r)).map(rowOf).filter((r) => r.words.size);
    // Buttons and names can sit around the overlap, so it may start and end a few rows in.
    let best = { length: 0, end: 0, from: 0 };
    for (let i = 0; i < out.length; i += 1) {
      for (let j = 0; j < Math.min(5, next.length); j += 1) {
        let n = 0;
        while (i + n < out.length && j + n < next.length && alike(out[i + n]!, next[j + n]!)) n += 1;
        if (n > best.length && i + n >= out.length - 4) best = { length: n, end: i + n, from: j + n };
      }
    }
    out = best.length >= 2 ? [...out.slice(0, best.end), ...next.slice(best.from)] : [...out, ...next];
  }
  return out.map((r) => r.text);
}

/**
 * Reads the words shown in a video. It looks every few seconds, then looks again only between two moments whose text differs.
 * The next still is opened while the current one is being read.
 */
export async function readVideo<S>(
  seconds: number | undefined, grab: (ms: number) => Promise<S>, read: (still: S) => Promise<string[]>, stopped: () => boolean, progress: (done: number, of: number) => void,
): Promise<string[][]> {
  // Shared videos come without a length. Those are followed past a minute for as long as new words appear.
  const known = !!seconds && seconds > 0;
  const length = known ? seconds : 180;
  const gap = Math.max(known ? Math.min(2, length / 5) : 2.5, length / 70);
  const usual = known ? Math.round(length / gap) : 24;
  const seen: { at: number; rows: string[] }[] = [];
  let failed: unknown;
  let opened = 0;
  let worked = 0;

  const look = async (times: number[], done: (n: number) => void, enough: () => boolean) => {
    const open = (at: number | undefined) => (at === undefined ? undefined : grab(Math.round(at * 1000)).then((still) => ({ still }), (error: unknown) => ({ error })));
    let next = open(times[0]);
    for (let i = 0; i < times.length && !stopped() && !enough(); i += 1) {
      done(i);
      const got = (await next)!;
      next = open(times[i + 1]);
      if ('error' in got) { failed = got.error; continue; }
      opened += 1;
      try { seen.push({ at: times[i]!, rows: await read(got.still) }); worked += 1; } catch (error) { failed = error; /* one frame that can't be read */ }
    }
    await next;
  };
  const same = (a: string[], b: string[]) => {
    const [x, y, both] = [mergeFrames([a]).length, mergeFrames([b]).length, mergeFrames([a, b]).length];
    return x === both && y === both;
  };
  const quiet = () => !known && seen.length > usual && seen.slice(-5).every((s) => same(s.rows, seen.at(-1)!.rows));

  await look(Array.from({ length: Math.floor(length / gap + 0.001) }, (_, i) => (i + 0.5) * gap), (n) => progress(Math.min(n, usual), usual * 1.5), quiet);
  // When every single frame fails, something is wrong with the reader, and that must not look like an empty video.
  if ((!opened || !worked) && !stopped()) throw failed ?? new Error('empty video');
  const between = seen.flatMap((s, i) => (i && !same(seen[i - 1]!.rows, s.rows) ? [(seen[i - 1]!.at + s.at) / 2] : [])).slice(0, 20);
  await look(between, (n) => progress(usual * (1 + n / between.length / 2), usual * 1.5), () => false);
  return seen.sort((a, b) => a.at - b.at).map((s) => s.rows);
}
