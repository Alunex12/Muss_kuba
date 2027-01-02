import { matchIngredient, parseLine } from './import.ts';
import { decode } from './html.ts';
import { isUnfinished, normalize, sayHow, splitPair } from './names.ts';
import { COMPONENT, INGREDIENTS, NUMBERED, STEPS, TIPS, VERBS } from './scan.ts';
import type { Ingredient } from './types.ts';

/** What a line of a recipe is, when it isn't simply one ingredient or one step. Every way in (picture, text, link, typing) uses these. */

const bare = (t: string) => t.replace(/^[\s\-–—•*·▢☐□○#]+/, '').replace(/[*\s]+$/, '').trim();

// ---- What sites write around an ingredient ----

const N = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])';
/** Units as sites shorten them. "c." is a cup, unless it is "c. à s.". */
const SHORT = '(?:kg|g|ml|cl|dl|l|litres?|liters?|oz|ounces?|lbs?|pounds?|cups?|c(?=\\.\\s+(?![àa][ .]))|tbsps?|tablespoons?|tsps?|teaspoons?)(?![\\p{L}])\\.?';
const re = (s: string, flags = 'iu') => new RegExp(s, flags);
const TWO_UNITS = re(`^(${N}\\s*${SHORT})\\s*/\\s*(?:${N})\\s*${SHORT}\\s*`);
const TIMES = re(`^(${N}\\s*${SHORT})\\s*[x×]\\s*\\d+\\s+`);
const UNIT_RANGE = re(`^${N}\\s*${SHORT}\\s*(?:to|-|–)\\s*(?=${N}\\s*${SHORT})`);
const ODD_RANGE = re(`^${N}\\s*(?:-|–|to)\\s*(?=\\d+\\s+\\d\\/\\d|\\d+\\/\\d|[¼½¾⅓⅔⅛]|\\d+[¼½¾⅓⅔⅛])`);
const SPACED_RANGE = re(`^(?:${N})\\s+[-–]\\s+(?=\\d)`);
const FULL = /\b(?:(?:lightly|tightly|firmly|loosely|well)[- ])?(?:packed|heaped|heaping|level|scant|rounded|generous)\s+/iu;
const PACKS = '(?:pkgs?|packages?|packets?|bags?|box(?:es)?|jars?|bottles?|containers?|tubs?|blocks?|cartons?)(?![\\p{L}])\\.?';
/** "1 (17-oz.) pkg. gnocchi" weighs 17 oz. */
const SIZED = re(`^(\\d+)\\s*\\(\\s*(${N})\\s*-?\\s*(oz|ounces?|g|ml|lbs?)\\.?\\s*\\)\\s*${PACKS}\\s*(?:of\\s+)?`);
/** "15 oz. can black beans", and "2 10 oz. cans". */
const CANNED = re(`^(?:(\\d+)\\s+(?:x\\s*)?)?(?:${N})[\\s-]*(?:oz|ounces?|g|ml)\\.?\\s*(?:cans?|tins?)\\s+(?:of\\s+)?`);
const COUNTED = re(`^(${N})\\s+((?:small|medium|large|whole|big)\\s+)?(?:heads?|ribs?|stalks?|stems?|ears?|bulbs?|loaf|loaves)\\s+(?:of\\s+)?(?=\\p{L})`);
const START = re(`^${N}\\s*(?:${SHORT}\\s*)?`);
const GARLIC = re(`^(${N})\\s+(?:(?:small|medium|large|whole)\\s+)?(?:garlic\\s+(?:heads?|bulbs?)|(?:heads?|bulbs?)\\s+(?:of\\s+)?garlic)(?![\\p{L}])`);

/** Takes out everything in brackets, also brackets in brackets, and gives back what stood in them. */
function unbracket(t: string): { text: string; notes: string[] } {
  let text = '';
  const notes: string[] = [];
  let deep = 0;
  for (const c of t) {
    if (c === '(') { if (deep) notes[notes.length - 1] += c; else notes.push(''); deep += 1; } else if (c === ')') { if (deep) deep -= 1; } else if (deep) notes[notes.length - 1] += c; else text += c;
    if (c === ')' && !deep) text += ' ';
  }
  return { text, notes };
}

/** How it has to be cut, when that is all that a piece of a line says: "finely chopped". The rest is a remark. */
const justHow = (t: string): string => { const s = t.replace(/^[\s,;–-]+/, '').split(/[,;(]|\s[-–]\s|\s(?:using|with|by|or|then|from|about|to)\s/)[0]!.trim(); return s && !/\d|[$*]/.test(s) && sayHow(s) ? s : ''; };

/**
 * "500g/ 1 lb (4 cups) cherry tomatoes (, halved (Note 2)) ($1.20*)" says "500g cherry tomatoes, halved" and a lot of remarks.
 * A line without any of that comes back exactly as it was.
 */
export function cleanLine(raw: string): string {
  let t = /&[#\w]+;/.test(raw) ? decode(raw) : raw;
  t = t.replace(/\u00a0/g, ' ').replace(/[”″]/g, '"');
  t = t.replace(SIZED, (_, n: string, q: string, u: string) => (Number(n) === 1 ? `${q.trim()} ${u} ` : Number.isNaN(Number(q)) ? `${n} ` : `${+(Number(n) * Number(q)).toFixed(2)} ${u} `));
  const { text, notes } = unbracket(t);
  t = text.replace(/\$\d+(?:\.\d+)?\**|(?<=[\p{L})]\s*)\*+/gu, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
  const lead = /^[\s\-–—•*·▢☐□○]*/.exec(t)![0];
  t = t.slice(lead.length).replace(GARLIC, (_, n: string) => `${(Number(n) || 1) * 10} cloves garlic`)
    .replace(CANNED, (_, n?: string) => `${n ?? 1} ${n && n !== '1' ? 'cans' : 'can'} `).replace(TWO_UNITS, '$1 ').replace(TIMES, '$1 ')
    .replace(UNIT_RANGE, '').replace(ODD_RANGE, '').replace(SPACED_RANGE, '').replace(COUNTED, '$1 $2');
  t = t.replace(re(`^(${N})\\s*c\\.\\s+(?![àa][ .])`), (_, n: string) => `${n.trim()} ${/^(?:1|[¼½¾⅓⅔⅛]|\d\/\d)$/.test(n.trim()) ? 'cup' : 'cups'} `).replace(re(`^(${N}\\s*(?:kg|g|ml|oz|lbs?|tbsps?|tsps?))\\.\\s*(?=\\p{L})`), '$1 ');
  if (/^[\d¼½¾⅓⅔⅛]/.test(t)) { const head = t.split(' ').slice(0, 6).join(' '); t = head.replace(FULL, '') + t.slice(head.length); }
  // "Pinch white pepper", "Few basil leaves".
  t = t.replace(/^(?:an?\s+)?pinch\s+(?:of\s+)?(?=(?:sea |kosher )?salt (?:and|&))/i, '').replace(/^(?:an?\s+)?pinch\s+(?:of\s+)?(?=\p{L})/iu, '1 pinch ').replace(/^(?:a\s+)?few\s+(?=.*\b(?:lea(?:f|ves)|sprigs?)\b)/i, '1 handful ');
  // Behind a comma: how it is cut stays, a remark goes.
  const [first, ...more] = t.split(/,\s+/);
  let name = first!;
  while (more.length && isUnfinished(name.replace(START, '') || name)) name += ` ${more.shift()}`;
  const remark = /^(?:plus|divided|to taste|as needed|for|optional|at room|such as|preferably|about|or|like|any|ideally|see|note|each|depending|not|if|use|from|well|patted|excess|leaves|seeds)\b/i;
  const how = [...more, ...notes.map(justHow)].map((x) => (notes.length || remark.test(x) || /["\d]/.test(x) ? justHow(x) : x)).filter((x) => x && !remark.test(x));
  name = name.replace(/\s+from\s+(?:an?|one|\d+)\s.*$/i, '');
  const out = [name.replace(/\s+-\s+(?=\D).*$/, '').trim(), ...new Set(how)].join(', ');
  return out === raw.trim() || !out ? raw : lead + out;
}

/** "Cooked white rice, chopped scallions, and toasted sesame seeds, for serving" is three things. */
function servedWith(line: string, known: Ingredient[]): string[] {
  const t = line.trim();
  if (/\d/.test(t) || !/,\s*(?:for|to)\s+(?:serv|garnish|top|sprinkl|decorat)\w*|^(?:cooked|thinly sliced|chopped|torn)\b.*(?:,|\band\b)/i.test(t)) return [line];
  const parts = t.replace(/,?\s*(?:for|to)\s+(?:serv|garnish|top|sprinkl|decorat)\w*.*$/i, '').split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 && parts.every((x) => x.split(' ').length <= 5) && parts.filter((x) => matchIngredient(known, pickName(x, known))).length * 2 >= parts.length ? parts : [parts.length === 1 ? parts[0]! : line];
}

/** "Plain flour / all-purpose flour", "cherry or grape tomatoes": the first of them that the app knows. */
export function pickName(name: string, known: Ingredient[]): string {
  if (!/\s*\/\s*|\s(?:or|ou)\s/i.test(name) || matchIngredient(known, name)) return name;
  const parts = name.split(/\s*\/\s*|\s+(?:and\/)?(?:or|ou)\s+/i).map((x) => x.trim()).filter((x) => x && !/^\d/.test(x));
  const last = parts.at(-1)?.split(' ').at(-1) ?? '';
  // "Cherry or grape tomatoes": the first word needs the last one.
  const tries = parts.flatMap((x, i) => (i < parts.length - 1 && !x.endsWith(last) ? [x.split(' ').length < 3 ? `${x} ${last}` : x, ...(x.includes(' ') || !parts.at(-1)!.includes(' ') ? [x] : [])] : [x]));
  const hit = tries.find((x) => matchIngredient(known, x));
  return hit ?? (parts[0]!.split(' ').length === 1 && parts.length > 1 && last !== parts.at(-1) ? `${parts[0]} ${last}` : parts[0] ?? name);
}
/** A whole line with one food in it, instead of a choice. */
const oneFood = (line: string, known: Ingredient[]): string => {
  const [head, ...rest] = line.split(', ');
  const m = re(`^([\\s•*-]*${N}?\\s*(?:(?:${SHORT}|cloves?|cans?|handfuls?|pinch)\\s+)?)(.+)$`).exec(head!);
  if (!m || !/\/|\s(?:or|ou)\s/i.test(m[2]!)) return line;
  const name = pickName(m[2]!, known);
  return name === m[2] ? line : [m[1]! + name, ...rest].join(', ');
};

// ---- Kitchen tools ----

/** Names end in the tool, so "lasagne sheets", "rice paper" and "chicken skewers" stay food. */
const TOOL = new RegExp(`(?:^|\\s)(?:${[
  '(?:mixing |salad |serving |glass |metal |large |medium |small |big )?bowls?', 'whisks?', '(?:hand |stand |electric |electric hand )mixers?', '(?:stick |hand |immersion )?blenders?', 'food processors?', '(?:frying |sauce|sheet |roasting |baking |cake |loaf |grill |saut[ée] |pie |non-?stick |springform )pans?', 'pans?', 'skillets?',
  '(?:cooking |stock|large |medium |small |heavy |soup )?pots?', '(?:baking|oven|roasting|cookie|sheet) (?:trays?|sheets?|dish(?:es)?|tins?)', 'casserole dish(?:es)?', '(?:cake|loaf|muffin|pie|cupcake) (?:tins?|liners?|cases?|moulds?|molds?)', 'dutch ovens?', 'ovens?', 'microwaves?', 'air ?fryers?', '(?:slow|pressure|rice) cookers?', 'instant pots?',
  'spatulas?', '(?:chef[’\']?s? |sharp |bread |paring )?knife', '(?:sharp )?knives', '(?:cutting|chopping) boards?', '(?:box |cheese )?graters?', 'microplanes?', 'sieves?', 'strainers?', 'colanders?', '(?:measuring|wooden|slotted|serving|metal) (?:cups?|spoons?|jugs?)', '(?:cups? and spoons?)', 'ladles?', 'tongs', 'peelers?', 'rolling pins?', '(?:pastry|basting|silicone) brush(?:es)?',
  '(?:meat |kitchen |food |instant[- ]read |candy |digital )?thermometers?', '(?:kitchen |digital |food )scales?', '(?:aluminiu?m |tin |kitchen )?foil', '(?:parchment|baking|greaseproof|wax|kitchen) paper', 'parchment', '(?:cling ?film|plastic wrap|saran wrap|paper towels?|kitchen towels?|cheesecloth)', '(?:cooling|wire) racks?', 'pip(?:ing|ette) bags?', 'ramekins?', '(?:mason|glass) jars?', 'pestle(?: and mortar)?', 'mortar(?: and pestle)?', 'timers?', 'aprons?', 'oven (?:mitts?|gloves?)', 'potato mashers?', 'garlic press(?:es)?', 'can openers?', 'zip-?(?:lock|top) bags?',
].join('|')})$`, 'i');
/** Too short to be safe at the end of a longer name. */
const TOOL_ALONE = /^(?:(?:\d+[- ]?inch|large|small|medium|big|wooden|metal|bamboo|sharp|a|an|some) )*(?:tins?|trays?|spoons?|forks?|skewers?|toothpicks?|woks?|griddles?|grills?|plates?|jars?|containers?|utensils?|brush(?:es)?)$/i;
/** French and Arabic say the tool first: "saladier moyen", "poêle antiadhésive". */
const TOOL_FIRST = /^(?:(?:grande?s?|petite?s?|moyen(?:ne)?s?) )?(?:saladiers?|fouets?|po[eê]les?|casseroles?|marmites?|cocottes?|faitouts?|fours?|plaques?(?: (?:de cuisson|a patisserie|du four))?|moules?(?: (?:a|de) (?:gateau|cake|tarte|manque|muffins?|charniere))|spatules?|couteaux?|planches? a decouper|passoires?|tamis|rapes?|mixeurs?|blenders?|robots?(?: .*)?|batteurs?(?: .*)?|rouleaux? a patisserie|papier (?:sulfurise|cuisson|aluminium|absorbant)|film (?:alimentaire|etirable)|cuilleres? en bois|ramequins?|economes?|maryses?|culs? de poule|thermometres?(?: .*)?|balances?(?: .*)?|poches? a douille|ecumoires?|louches?)(?= |$)|^(?:وعاء|طنجره|قدر|مقلاه|صينيه|خلاط|مضرب|سكين|ملعقه خشبيه|لوح تقطيع|مصفاه|مبشره|فرن|ورق زبده|ورق خبز|قالب|شوايه|نشابه)(?= |$)/;

/** "1 large mixing bowl", "baking tray lined with paper": something to cook with, not to eat. */
export function isTool(line: string): boolean {
  const t = bare(line);
  if (!t || t.length > 70) return false;
  const name = normalize(parseLine(t)?.name ?? t).replace(/^(?:\d+|an?|une?)[- ]/, '').replace(/\s+(?:for|to|with|lined|big enough|large enough|pour|avec|or|ou)\s.*$/, '').trim();
  // "moules" are mussels, unless it says for what.
  return TOOL.test(name) || TOOL_ALONE.test(name) || TOOL_FIRST.test(name);
}

// ---- Water from the tap ----

const PLAIN_WATER = /^(?:(?:hot|cold|warm|lukewarm|tepid|boiling|boiled|iced?|ice[- ]cold|chilled|tap|filtered|room temperature|fresh|salted|cooking|pasta|extra|more|additional|very|just|a little|some|of|splash|dash|drizzle|glass(?:es)?|cups?)\s+)*water(?:\s+(?:as needed|if needed|for .*|to .*|at .*|hot|cold|warm|boiling))?$|^(?:(?:un peu |verres? |filet |trait )?d['e ]\s?)?(?:l')?eau(?:\s+(?:froide|chaude|tiede|bouillante|glacee|de cuisson|salee|du robinet|temperee|pour .*))*$|^ماء?(?:\s+(?:بارد|ساخن|دافئ|دافي|مغلي|فاتر|مثلج|للسلق|للطبخ))*$|^مي(?:ه|اه)(?:\s+(?:بارده|ساخنه|دافئه|مغليه|فاتره))*$/;
/** Plain water. Rose water, coconut water and sparkling water have to be bought, so they stay ingredients. */
export const isWater = (name: string): boolean => PLAIN_WATER.test(normalize(name).replace(/ء$/, 'ء'));

// ---- Two ingredients on one line ----

const Q = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛]|[٠-٩]+)';
const U = '(?:kg|g|gr|grams?|grammes?|ml|cl|dl|l|lit(?:er|re)s?|cups?|tasses?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|cloves?|gousses?|cans?|tins?|bo[iî]tes?|slices?|tranches?|handfuls?|poign[ée]es?|pinch(?:es)?|pinc[ée]es?|bunch(?:es)?|c\\.? ?[àa] ?\\.?[sc]\\.?|cuill[èe]res? [àa] (?:soupe|caf[ée]))';
/** Where another amount starts in the middle of a line. */
const NEXT = new RegExp(`(?:\\s*[,;+&]\\s*|\\s+)(?:(?:and|et|plus|و)\\s*)?(?=${Q}(?:\\s*(?:-|–|to|à)\\s*${Q})?\\s*(${U}(?![\\p{L}])\\.?)?\\s*(?:of\\s+|de\\s+|d['’])?\\p{L}{2})`, 'giu');
const STARTS = new RegExp(`^${Q}`, 'u');
/** The number still belongs to what stands before it: "about 200 g", "or 1/2 cup cream", "2 x 400 g". */
const HELD = /(?:^|\s)(?:about|approx\.?|approximately|around|or|ou|of|to|à|a|each|per|par|x|×|from|de|environ|no\.?|number|type|size|taille|until|for|pour|into|in|en|en|أو|حوالي|من)$/i;
const PACK = /^(?:packs?|packets?|packages?|pkgs?|bags?|box(?:es)?|jars?|blocks?|tubs?|sachets?|paquets?|bottles?|cartons?|containers?|x|large|small|medium|عبوه|كيس|علبه)$/;

const ONLY_UNIT = new RegExp(`^${U}$`, 'iu');
/** "1 tbsp soy sauce 1/2 tsp honey" is two ingredients: a whole one, and then another amount with a name of its own. */
export function splitAmounts(line: string, known: Ingredient[] = []): string[] {
  const t = bare(line);
  if (!STARTS.test(t)) return [line];
  // "1 cup plus 2 tbsp sugar" is one food in two amounts.
  const two = new RegExp(`^(${Q}\\s*${U})\\.?\\s*(?:\\+|&|plus|and|et)\\s*(${Q}\\s*${U})(?!\\p{L})\\.?\\s+(.+)$`, 'iu').exec(t);
  if (two) return [`${two[1]} ${two[3]}`, `${two[2]} ${two[3]}`];
  const out: string[] = [];
  let from = 0;
  for (const m of t.matchAll(NEXT)) {
    const at = m.index;
    if (at <= from) continue;
    const before = t.slice(from, at);
    // Inside brackets it is a remark: "1 can tomatoes (about 400 g of them)".
    if ((t.slice(0, at).match(/\(/g)?.length ?? 0) > (t.slice(0, at).match(/\)/g)?.length ?? 0) || HELD.test(before)) continue;
    const after = t.slice(at + m[0].length);
    const [a, b] = [parseLine(before), parseLine(after.replace(NEXT, '\n').split('\n')[0]!)];
    if (!a || !b || !a.qty || !b.qty || PACK.test(normalize(a.name)) || ONLY_UNIT.test(a.name) || isUnfinished(a.name) || isUnfinished(b.name) || /^(?:for|to|more|extra|pour|of|plus|à|inch|cm|mm|minutes?|min|degrees?|percent|large pieces|pieces)(?:\s|$)/i.test(b.name)) continue;
    // Without a unit, "2 eggs" has to be something the app knows.
    if (!m[1] && !(matchIngredient(known, a.name) && matchIngredient(known, b.name))) continue;
    out.push(before.trim());
    from = at + m[0].length;
  }
  return out.length ? [...out, t.slice(from).trim()] : [line];
}

// ---- Sections: sauce, meat, toppings ----

/** Parts of a page that aren't the recipe. What stands under them is skipped. */
export const ASIDE = /^\W*(?:description|about (?:this|the) .{2,30}|why (?:you|we|this|i)\b.{2,40}|introduction|intro|overview|nutrition(?:al)?(?: facts| info(?:rmation)?| values?)?|[àa] propos.{0,30}|pr[ée]sentation|valeurs? nutritionnelles?|(?:ال)?وصف|نبذة.{0,20}|القيم(?:ة)? الغذائية|(?:(?:special |kitchen |cooking )?(?:equipment|utensils?|tools?|cookware)|mat[ée]riel|ustensiles?|[ée]quipement)(?: (?:needed|list|used|n[ée]cessaires?|you(?:['’]ll)? need))?|(?:ال)?(?:أدوات|ادوات|معدات)(?: .{0,15})?)\s*:?\W*$/i;

const named = (t: string): string => {
  const n = bare(t).replace(/\s*[:：]\s*$/, '').replace(/^(?:ingr[ée]dients?|المكونات|المقادير|مكونات|مقادير)\s+(?:(?:for|pour)\s+)?/i, '').replace(/^(?:for|pour)\s+/i, '').replace(/^(?:the|la|le|les|l['’])\s*/i, '').replace(/\s+ingredients$/i, '').trim();
  const calm = n === n.toUpperCase() ? n.toLowerCase() : n;
  return calm.charAt(0).toUpperCase() + calm.slice(1);
};
/** The name of a part of the recipe: "For the sauce:", "Toppings". Nothing for any other line. */
export function sectionName(line: string): string | null {
  const t = bare(line);
  if (!t || t.length > 42 || /\d/.test(t) || ASIDE.test(t)) return null;
  // "Ingredients for the sauce", and not "Ingredients".
  if (INGREDIENTS.test(t)) return /^(?:ingr[ée]dients?)\s+(?:for|pour)\s+(?:the|la|le|les|l['’])\s*\p{L}/iu.test(t) ? named(t) : null;
  if (STEPS.test(t) || TIPS.test(t) || /^(?:notes?|tips?|astuces?)\s*:?$/i.test(t)) return null;
  return /[:：]$/.test(t) && t.split(/\s+/).length <= 6 && /\p{L}{2}/u.test(t) ? named(t) : COMPONENT.test(t) ? named(t) : null;
}

export interface Section { name: string; lines: string[] }
/** Splits text, one line per thing, at its headings. What stands before the first one has no name. A word such as "Sauce" is only a heading when something follows it. */
export function sectionsOf(text: string): Section[] {
  const out: Section[] = [{ name: '', lines: [] }];
  const all = text.split('\n');
  all.forEach((l, i) => {
    const name = sectionName(l);
    const next = all.slice(i + 1).find((x) => x.trim());
    if (name && (/[:：]\s*$/.test(l) || (next !== undefined && !sectionName(next)))) out.push({ name, lines: [] });
    else out.at(-1)!.lines.push(l);
  });
  return out;
}
/** Headings with something under them, and no line twice in one part. One heading over everything says nothing, so it goes. */
export function neatSections(lines: string[]): string[] {
  const parts = sectionsOf(lines.join('\n')).map((p) => ({ ...p, lines: [...new Set(p.lines.filter((l) => l.trim()))] })).filter((p) => p.lines.length);
  return parts.length === 1 ? parts[0]!.lines : parts.flatMap((p) => (p.name ? [`${p.name}:`, ...p.lines] : p.lines));
}
/** Adds lines that belong to no part, above the first heading. */
export function addLines(text: string, lines: string[]): string {
  const [first, ...rest] = sectionsOf(text.trimEnd());
  return [...first!.lines, ...lines, ...rest.flatMap((p) => [`${p.name}:`, ...p.lines])].filter((l) => l.trim()).join('\n');
}

/** Takes a list apart: one ingredient per line, without tools, and with plain water set aside. */
export function sortIngredients(lines: string[], known: Ingredient[] = []): { lines: string[]; water: string[]; tools: string[] } {
  const out = { lines: [] as string[], water: [] as string[], tools: [] as string[] };
  for (const l of lines.flatMap((x) => (sectionName(x) && /[:：]\s*$/.test(x) ? [x] : splitAmounts(cleanLine(x), known).flatMap((y) => servedWith(y, known)).flatMap(splitPair).map((y) => oneFood(y, known))))) {
    if (!l.trim()) continue;
    if (sectionName(l) && /[:：]\s*$/.test(l)) out.lines.push(l);
    else if (isTool(l)) out.tools.push(bare(l));
    else { const p = parseLine(l); if (p && isWater(p.name)) { if (p.qty) out.water.push(bare(l)); } else out.lines.push(l); }
  }
  return out;
}

/** One line the way `sortIngredients` leaves it. */
export const tidyLine = (line: string, known: Ingredient[]): string => sortIngredients([line], known).lines[0] ?? line;

// ---- Praise ----

const STRONG = /(?<!\p{L})(?:delicious(?:ly)?|tasty|yum+y?|mouth-?watering|crowd[- ]pleas\w*|family (?:favou?rite|loves?)|comfort food|perfect (?:for|as)|irresistible|finger[- ]lick\w*|you(?:['’]ll| will)(?: absolutely)? love|(?:the )?best .{0,40}(?:recipe|ever)|must[- ]try|weeknight|go-to|d[ée]licieu\w+|savoureu\w+|gourmande?s?|parfaite?s? pour|id[ée]ale?s? pour|un r[ée]gal|recette (?:facile|rapide|simple)|لذيذ(?:ة|ه)?|شهي(?:ة|ه)?|ألذ|وصفة (?:سهلة|سريعة))(?!\p{L})/iu;
const MILD = /(?<!\p{L})(?:easy|quick|simple|healthy|amazing|incredible|love[sd]?|favou?rite|best|cozy|hearty|juicy|flavou?rful|budget|family|kids|ready in|facile|rapide|simple|famille|enfants|maison|سهلة?|سريعة?|رائعة?|صحية?)(?!\p{L})/giu;
/** Something happens to the food, so it may be a step after all. */
const DOES = /(?<!\p{L})(?:add(?:ed|ing)?|bake[ds]?|baking|boil\w*|chop\w*|combine\w*|cook(?:ed|ing|s)?|cool\w*|cover\w*|cut(?:ting)?|drain\w*|drizzl\w*|fold\w*|fr(?:y|ied|ying)|grill\w*|heat\w*|marinat\w*|mix\w*|pour\w*|preheat\w*|roast\w*|saut[ée]\w*|season\w*|sear\w*|simmer\w*|slic\w*|spoon\w*|spread\w*|sprinkl\w*|stir\w*|tast(?:e|es|ing)|toss\w*|whisk\w*|until|ajout\w+|cuire|cuisson|coup\w+|m[ée]lang\w+|vers(?:er|ez)|jusqu\w+|أضف|اخلط|اطبخ|حتى)(?!\p{L})/iu;

/** "Delicious, easy" and "The best chicken you’ll ever have!" tell about the dish. Nothing to do here. */
export function isPraise(t: string): boolean {
  const s = bare(t);
  if (!s || s.length > 260 || NUMBERED.test(s) || VERBS.test(s)) return false;
  return !DOES.test(s) && (STRONG.test(s) || (s.match(MILD)?.length ?? 0) >= 2);
}
/** Praise and an action in one sentence. Kept, and shown to have a look at. */
export const soundsLikePraise = (t: string): boolean => { const s = bare(t); return !NUMBERED.test(s) && !VERBS.test(s) && STRONG.test(s); };

/** Takes praise off the start and the end of each step, and steps that only repeat the description. Never all of them. */
export function withoutPraise(steps: string[], about = ''): string[] {
  const split = (t: string) => t.split(/(?<=[.!?؟])\s+/);
  const said = new Set(split(about).map(normalize).filter((x) => x.length > 12));
  const talk = (t: string) => isPraise(t) || said.has(normalize(t));
  const out = steps.flatMap((s) => {
    const parts = split(s);
    while (parts.length && talk(parts[0]!)) parts.shift();
    while (parts.length && talk(parts.at(-1)!)) parts.pop();
    return parts.length ? [parts.join(' ')] : [];
  });
  return out.some((s) => !sectionName(s)) ? out : steps;
}
