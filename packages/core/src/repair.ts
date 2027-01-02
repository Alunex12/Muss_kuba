import { ingredients } from './ingredients.ts';
import type { TextLine } from './scan.ts';
import { normalize, singular, wordsWeKnow } from './names.ts';

/**
 * Text readers mix up letters that look alike: "cucurnber", "oIive", "l tbsp", "2009 flour". This puts back the word that was
 * meant, but only when the result is a cooking word and what was read is not. Used for pictures and videos, never for typed text.
 */

const COOKING = `the and for with then until from into over all your you are not but has have this that when each per out off can will its our how what more less very just also only both
add bake beat blend boil bring brown brush chop coat combine cook cool cover crack cut dice drain drizzle dry fill flip fold fry garnish grate grill heat knead layer leave let marinate mash melt mince mix peel place pour preheat press put reduce remove
rest rinse roast roll saute season sear serve shape simmer slice soak spread sprinkle squeeze stir strain take top toss transfer turn warm wash whisk refrigerate freeze chill wrap line grease dust drop spoon scoop arrange repeat enjoy
ingredients ingredient method directions instructions steps step preparation recipe serves servings makes minutes minute mins min hours hour total time prep cook oven stove pan pot bowl skillet saucepan tray sheet dish plate lid knife spoon blender mixer
wipe medium high low heat large small big golden brown tender soft crisp crispy thick thin smooth fluffy fragrant cooked done ready hot cold warm water taste optional extra needed room temperature together well evenly gently slowly quickly
cup cups tbsp tsp tablespoon tablespoons teaspoon teaspoons gram grams pound pounds ounce ounces pint quart liter litre can cans tin clove cloves slice slices piece pieces pinch handful bunch head stick sprig
salad soup sauce dressing dip curry stew pasta rice bread cake cookies pie pizza sandwich wrap bowl toast smoothie marinade filling topping dough batter crust easy quick creamy mediterranean chicken beef lamb fish turkey steak ground minced
chopped sliced diced minced grated peeled crushed shredded cubed halved quartered mashed melted softened beaten whisked drained rinsed washed toasted trimmed finely thinly roughly freshly fresh dried frozen canned cherry juice zest
side sides both half thirds quarter first next last finally meanwhile once after before about around least most center middle top bottom inside outside surface mixture everything remaining rest
ajouter ajoutez melanger melangez cuire faites faire laisser laissez verser versez chauffer couper coupez servir servez ingredients preparation recette minutes personnes farine beurre lait oeufs sucre poivre dans avec pour les des une puis jusqu pendant four eau cuillere soupe cafe gousses`.split(/\s+/);
/** Foods the app has no entry for. A pear must not become a pea. */
const OTHER_FOODS = `pear pears peach peaches plum plums cherry cherries cranberries raspberries blueberries blackberries grape grapes kiwi papaya melon watermelon pineapple guava lychee fig figs apricot apricots prune prunes pomegranate grapefruit mandarin coconut
kale chard endive radicchio cress fennel parsnip parsnips turnip turnips radish radishes swede asparagus artichoke artichokes shallot shallots chives sage tarragon marjoram chervil saffron nutmeg sumac allspice fenugreek capers anchovies pickles yam yams taro cassava plantain sprouts butternut courge
veal duck goose rabbit venison sole cod trout sardine sardines mackerel squid crab lobster mussels clams scallops octopus partridge fowl hare goat offal liver
brie gouda gruyere mascarpone burrata paneer kefir labneh ghee custard latte lard suet margarine
miso mirin nori tempeh seitan sriracha gochujang pesto ketchup molasses syrup jam jelly treacle tamarind polenta semolina barley rye spelt millet buckwheat pecans cashews pistachios hazelnuts pecan cashew pistachio hazelnut macadamia
coffee tea teas cola juice vinaigrette gingerbread crepe crepes croquettes tamale tamales smoothies patties gumbo pimento garlicky lemony cheesy peppery streaky beefsteak sucrose lait mayo chou mini granola cantaloupe honeydew maple glycerin crema blackberry blueberry raspberry cranberry`.split(/\s+/);
/** Ordinary English and French words that look like a misread cooking word ("set" and "sel", "than" and "thin"). Never changed. */
const LEAVE = new Set(`applesauce bare blackens blackhead blackheads blackout blackouts blacktop blacktopping blacktops buttercup buttercups buttermilk campers cheesecake cheesecakes chord chords cluck clucks cornbread cornflakes coverall cutlets cutoffs dam dams darkens darkroom darkrooms egghead eggheads farces firmes fishbowl fishbowls freshens freshwater fronts goal goals groundless headfirst headlight headlights headline headlines headlong headquarter headquarters headrest headrests headroom hotcake hotcakes hothead hotheads hotshot jellyfish jetties jetty jollies leaflet leaflets limelight liners lip lips longtime lord lords morasses noticing offspring overall overhead overlong overshot peppermint peppermints pervert perverts poaches potties preaches prickles purposeful reddish redhead redheads rivers sale sales saltwater seaside seasides selfish sidelong smocked soie sourdough sourdoughs soybean soybeans spell spells sprees springtime stirred sundries sunlight sweetens tard timetable transferred turntable whitewash whitewashed yarn yarns streak streaks aground ait alive alters applies arc arcs arranged backing bail bailed bails baited bales balking balled banking bares barking basking bath baths battery bawl bawls bead beads beau belt belts bias blanched block blocks
blonder blonds bolted boss bow bows boy boys braking branched brandies brawn broiled brood broods buffer buffers butler butlers buttery canneries cap capped caps cat cats chap chapped chaps chauffeur cheesed chilliest
choirs clan clans cle clip clips clone clones clovers coal coals coarsen coarser cock cocked cocks coke cokes combined con concentrer conned cons copped copper coppers corp corps cosies couples courage crisply crock
crocks crooked crooks crumbed crumble cult cults curt dances don donc dons dope dopes dork dorks dote dotes doubled doubler dove doves drizzled elates encumber encumbers entrer fake fakes far feasts fender fenders fights
fin fins fitting fittings flacon flanked formes fortes franks fray frays freezer fut gentiles gentries gentry graces grafted granted granulate gras grasses greased gritting groin groins grope gropes grossed grosser
gyrated hailed halt halter halters halts hat hatches hats hay hays heal heals hell hopeless hotter hove howl howls hunch hut huts ifs ils info insider kennel kennels lake lakes lapping law laws lender lenders levers
loaves lop lopping lops loss lost lovers loyer loyers mal manque mar mare mares marinaded marinated mars mast masts mesdames methode minuted minuter minutest moi mois molted naturel needled nouveaux oaf oafs odd odds
offers ont ore ores otters outsider palate palates pale pales pap pat pats paye payes peered peppier personnels pierces pigment pilled pitied poodle poodles pooled poste postes powdery powered pur purposed quartier
quartz racket rackets railed ratted reduced refrigerated removed remover repeal repeals revels revers rightly rights roam roams roost roosted roosts rope ropes rotted rouges row rows sailed saluted sante say says
scar scars scoured seceded see sees separate servers set sets shifted shimmer shoots silted slacks slaves slew slews slick slicked slicks slimmer sluiced sluices snores soles solide solides sores sourced sparing spliced
splices springy sprinkled sprinkler squeezed stack stacks stave staves stones sultans sup surfaced swerves swimmer tap tapping taps terme termes than thou thous tight tightly tights till tilling tills tilting tip tips
titling titre titres told tom tong tongs toppling tour tours tow tows transfert tree trees trench tries try unfits vanities verses vous wafer wafers welt welts whale whales while whiles whores wilt wilts worm worms`.split(/\s+/));
const KINDS = 'asian spicy creamy greek mexican italian indian thai korean japanese mediterranean moroccan french everything crispy crunchy sweet sour smoky simple easy quick classic'.split(' ');
const vocabulary = new Set([...COOKING, ...KINDS, ...OTHER_FOODS, ...wordsWeKnow, ...ingredients.flatMap((i) => [i.name, i.one, i.many, ...(i.aliases ?? [])])].flatMap((n) => normalize(n).split(/[^a-z']+/)).filter((w) => w.length > 1));
const isWord = (w: string) => vocabulary.has(w) || vocabulary.has(singular(w)) || vocabulary.has(`${w}s`);

const foods = new Set([...wordsWeKnow, ...ingredients.flatMap((i) => [i.name, i.one, i.many])].flatMap((n) => normalize(n).split(/[^a-z]+/)).filter((w) => w.length > 2));
const isFood = (w: string) => foods.has(normalize(w)) || foods.has(singular(normalize(w)));
const isUnit = (w: string) => /^(?:tsp|tbsp|cup|can|slice|clove|handful|teaspoon|tablespoon|pint|pinch|head|bunch|stick|lb|oz|kg|litre|liter)s?$/i.test(w);

/** What was read, and what it may have been. */
const LOOKALIKE: [string, string][] = [
  ['rn', 'm'], ['m', 'rn'], ['nn', 'm'], ['vv', 'w'], ['cl', 'd'], ['d', 'cl'], ['ii', 'u'], ['li', 'h'], ['lc', 'k'], ['i', 'l'], ['l', 'i'], ['1', 'l'], ['1', 'i'], ['|', 'l'], ['0', 'o'], ['5', 's'], ['8', 'b'], ['6', 'b'], ['9', 'g'], ['q', 'g'], ['g', 'q'],
  ['j', 'i'], ['t', 'l'], ['l', 't'], ['f', 't'], ['t', 'f'], ['c', 'e'], ['e', 'c'], ['o', 'c'], ['c', 'o'], ['o', 'a'], ['a', 'o'], ['n', 'u'], ['u', 'n'], ['v', 'y'], ['y', 'v'], ['u', 'v'], ['v', 'u'], ['h', 'b'], ['b', 'h'], ['z', 's'], ['s', 'z'], ['r', 'i'], ['p', 'n'],
];
const swaps = (w: string): string[] => LOOKALIKE.flatMap(([a, b]) => {
  const out: string[] = [];
  for (let i = w.indexOf(a); i >= 0; i = w.indexOf(a, i + 1)) out.push(w.slice(0, i) + b + w.slice(i + a.length));
  // The same mix-up all through one word: "eqqs".
  if (out.length > 1) out.push(w.replaceAll(a, b));
  return out;
});
const memory = new Map<string, string | null>();
/** The cooking word this was meant to be, or null. */
function meant(word: string): string | null {
  const known = memory.get(word);
  if (known !== undefined) return known;
  let found: string | null = null;
  const once = swaps(word);
  found = once.find(isWord) ?? null;
  // Two mix-ups in one word are only believed when the word is long enough to be sure.
  if (!found && word.length >= 6) for (const w of once) { found = swaps(w).find(isWord) ?? null; if (found) break; }
  // A letter dropped or doubled: "tomatos", "parmessan".
  if (!found && word.length >= 7) {
    const near = [...vocabulary].filter((v) => v.length >= 6 && Math.abs(v.length - word.length) === 1 && v[0] === word[0] && oneApart(v, word));
    if (near.length === 1) found = near[0]!;
  }
  if (memory.size > 4000) memory.clear();
  memory.set(word, found);
  return found;
}
function oneApart(a: string, b: string): boolean {
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i += 1;
  return short.slice(i) === long.slice(i + 1);
}

const NAMES = [...new Set(ingredients.flatMap((i) => [i.name, i.one, i.many, ...(i.aliases ?? [])]).map((n) => n.toLowerCase()))].filter((n) => n.length > 3);
function nearestFood(name: string): string | null {
  const plain = normalize(name);
  if (/^olive (?!oil)(?:o\w{0,3}|ail|cil)$/.test(plain)) return 'olive oil';
  const words = plain.split(/[^a-z']+/).filter(Boolean);
  if (words.length > 3 || words.every(isWord)) return null;
  const allowed = plain.length < 7 ? 1 : plain.length < 10 ? 2 : 3;
  let best: string | null = null;
  let least = allowed + 1;
  for (const n of NAMES) {
    if (Math.abs(n.length - plain.length) > allowed) continue;
    const d = distance(normalize(n), plain, least);
    if (d < least) { least = d; best = n; }
  }
  return best;
}
function distance(a: string, b: string, stop: number): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) >= stop) return stop;
    row = next;
  }
  return row[b.length]!;
}

const UNITS: Record<string, string> = { tosp: 'tbsp', tbps: 'tbsp', thsp: 'tbsp', tbsd: 'tbsp', tbsn: 'tbsp', ibsp: 'tbsp', lbsp: 'tbsp', tbso: 'tbsp', isp: 'tsp', lsp: 'tsp', tps: 'tsp', tso: 'tsp', tsn: 'tsp', tsd: 'tsp', cuo: 'cup', cuos: 'cups', cuns: 'cups', gup: 'cup', cud: 'cup', rnl: 'ml', mi: 'ml', m1: 'ml', tbap: 'tbsp', thap: 'tbsp', tbep: 'tbsp', tbsnp: 'tbsp', tap: 'tsp', tep: 'tsp', sp: 'tsp', ttsp: 'tsp', doves: 'cloves', dove: 'clove', loan: 'can', ean: 'can', kq: 'kg', kg: 'kg', ib: 'lb', '1b': 'lb', ibs: 'lbs', '0z': 'oz', qr: 'g', q: 'g' };
const SPOON = '(?:cups?|tbsps?|tsps?|tablespoons?|teaspoons?)';
/** Grams and millilitres that come from ounces, pounds and cups. */
const USUAL = new Set([14, 28, 57, 113, 114, 118, 142, 170, 198, 226, 227, 236, 237, 241, 283, 284, 341, 354, 396, 397, 453, 454, 473, 567, 568, 680, 794, 907, 908]);
const FRACTION: Record<string, string> = { 12: '1/2', 13: '1/3', 14: '1/4', 23: '2/3', 34: '3/4', 18: '1/8' };

export interface Repaired { text: string; /** Lines whose amount was worked out, so a person should look at them. */ unsure: string[] }

function repairLine(raw: string, half = false): { line: string; guessed: boolean } {
  let guessed = false;
  // "3. cloves garlic" is an amount with a speck after it, not step 3.
  raw = raw.replace(/^(\W*\d+)\s?[.:;]\s+(?=(\p{L}+))/u, (all, n: string, w: string) => (isUnit(w) ? `${n} ` : all));
  const numbered = /^\s*\d+[.)]\s/.test(raw);
  // A round bullet is read as almost anything: "+", "*", "e", "¢". Whatever comes before the first word or amount goes.
  const quoted = /^\s*["“'‘][^"”]*["”'’]/.test(raw);
  let t = raw.replace(quoted ? /^\s+/ : /^\s*[^\p{L}\p{N}%(|]+\s*(?=[\p{L}\p{N}%|(])/u, '').replace(/^\s*[eo]\s+(?=\d)/, '').trim();
  if (/^legs?$/i.test(t)) t = '1 egg';
  // "RAINB0W", and "(¼ inch)" whose fraction was missed.
  t = t.replace(/(?<=\p{Lu})0(?=\p{Lu})/gu, 'O').replace(/(?<=\p{Ll})0(?=\p{Ll})/gu, 'o').replace(/\s*\(\s*(?:inch(?:es)?|in\.?|cm)\s*\)/i, '');
  // "Mexican crema / sour cream -/2 cup": the amount stands last. In front, the rules below can check it.
  const last = numbered ? null : new RegExp(`^(\\p{L}[^\\d:;.!?]{1,48}?)\\s*[-–—]+\\s*([\\d/¼½¾⅓⅔⅛%\\s]{0,6}?|[YyVvIl]\\/?[24]|[A-Za-z]\\s?)\\s*(${SPOON}|g|ml|kg|oz|lb)\\s*$`, 'u').exec(t);
  if (last) t = `${last[2]!.trim()} ${last[3]} ${last[1]!.trim()}`.trim();
  // ½ and ¼ are drawn so small that they come out as a letter: "h cup granola", "M cup raisins". Which of the two it was can't be told.
  const letter = /^(?:[hHMmKkVvWwXxYyNnZzUu#¥£€&]|[yYvV]\/?2|\/\s?[24])\s?(cup|tsp|tbsp)(?=\s|\p{L}{3})\s?/u.exec(t);
  if (letter && !numbered && !isWord(normalize(/^\p{L}+/u.exec(t)?.[0] ?? ''))) { t = `½ ${letter[1]} ${t.slice(letter[0].length)}`; guessed = true; }
  // "1tsp", "ltbsp", "4slice": a number stuck to its unit.
  t = t.replace(/^(\d+(?:\/\d)?|[lLIi|])\s?((?:tsp|tbsp|cup|can|slice|clove|handful|teaspoon|tablespoon|pint|head|bunch|stick)s?)\b/i, (_, n: string, u: string) => `${/\d/.test(n) ? n : 1} ${u.toLowerCase()}`);
  t = t.replace(/^1\s?cup(\p{L}{3,})/iu, '1 cup $1').replace(/^(\d+(?:\/\d)?|[½¼¾⅓⅔])\s?(tsp|tbsp|cups(?=[^s])|cup(?=[^s]))(\p{L}{3,})/iu, '$1 $2 $3').replace(/^(\d+)\s*go\s/, '$1 g ').replace(/^(\d{2,4})\.\s?9\s+(?=\p{L})/u, '$1 g ').replace(/^(\d+ g) four\b/, '$1 flour');
  t = t.replace(/^(\d+\s?(?:g|ml|kg))\s?[:;.]\s?(?=\p{L})/u, '$1 ').replace(/^(\d+)\s?g(\p{L}{3,})/u, (all, n: string, w: string) => (isFood(w) && !isWord(normalize(`g${w}`)) ? `${n} g ${w}` : all));
  // "lonion", "Tlemon", "Stomatoes": a number stuck to the food.
  const stuck = /^([lLITtiS])(\p{L}{3,})(?=$|[\s,])/u.exec(t);
  if (stuck && !isWord(normalize(stuck[1]! + stuck[2]!)) && !LEAVE.has(normalize(stuck[1]! + stuck[2]!))) {
    const rest = isFood(stuck[2]!) ? stuck[2]! : meant(normalize(stuck[2]!));
    if (rest && isFood(rest)) { t = `${stuck[1] === 'S' ? 3 : 1} ${rest}${t.slice(stuck[0].length)}`; guessed = true; }
  }
  // Words first, so units and names are right when the amounts are looked at.
  // "Sesameoil", "cucumbersalad": the space between was missed.
  t = t.replace(/\p{L}{7,}/gu, (w) => {
    const plain = normalize(w);
    if (plain.length !== w.length || isWord(plain) || LEAVE.has(plain)) return w;
    for (let i = w.length - 3; i >= 3; i -= 1) {
      const [a, b] = [plain.slice(0, i), plain.slice(i)];
      if (isWord(a) && isWord(b) && (foods.has(a) || foods.has(b) || OTHER_FOODS.includes(b))) return `${w.slice(0, i)} ${w.slice(i)}`;
    }
    return w;
  });
  t = t.replace(/[\p{L}\d|']+/gu, (w, at: number, all: string) => {
    if (/^\d+$/.test(w) || /^\d+(?:g|kg|ml|cl|l|oz|lb|cm|c|f|min|mins|h)$/i.test(w)) return w;
    const plain = normalize(w);
    const afterNumber = /[\d¼½¾⅓⅔⅛]\s*$/.test(all.slice(0, at));
    if (afterNumber && UNITS[plain]) return UNITS[plain];
    const glued = /^(\d+)([a-z01]{1,4})$/i.exec(w);
    if (glued && UNITS[glued[2]!.toLowerCase()]) return `${glued[1]} ${UNITS[glued[2]!.toLowerCase()]}`;
    // "l0 minutes", "3O g": letters inside a number.
    if (/^[\dlIOo|]+$/.test(w) && /\d/.test(w)) return w.replace(/[lI|]/g, '1').replace(/[Oo]/g, '0');
    if (plain.length < 3 || LEAVE.has(plain) || isWord(plain) || /['’]/.test(w)) {
      // "oIive" lowercases to a non-word, but "SaIt" and "fIour" only differ by a capital I.
      return w;
    }
    const fixed = meant(plain);
    if (!fixed) return w;
    return w === w.toUpperCase() && /\p{L}{2}/u.test(w) ? fixed.toUpperCase() : /^\p{Lu}/u.test(w) ? fixed.charAt(0).toUpperCase() + fixed.slice(1) : fixed;
  });
  const one = /^[lI|!]\s+(?=(\p{L}+))/u.exec(t);
  if (one && isWord(normalize(one[1]!)) && !/^(?:love|am|have|use|like|add|made|make|always|just)$/i.test(one[1]!)) t = `1 ${t.slice(one[0].length)}`;
  t = t.replace(/\b(of|for|to)\s+[lI|]\s+(?=\p{L})/gu, '$1 1 ').replace(/^[lI|]\s*\/\s*(?=\d)/, '1/').replace(/^(\d)\s*[lI|]\s*\/\s*(\d)\b/, '$1 1/$2');

  // "ttsp" can be tsp or tbsp.
  if (/\d\s*ttsp\b/i.test(raw)) guessed = true;
  const next = (re: RegExp) => { const m = re.exec(t); return !numbered && m && (isUnit(m[1]!) || isFood(m[1]!)) ? m : null; };
  // "T carrot" and "i tbsp honey" were a 1. "s eggs" was a 5.
  const single = next(/^[tTiJj\]\[/]\s+(\p{L}+)/u);
  if (single) { t = `1 ${t.slice(1).trimStart()}`; guessed = true; }
  const five = next(/^[sS]\s+(\p{L}+)/u);
  if (five) { t = `${isUnit(five[1]!) ? 5 : 3} ${t.slice(1).trimStart()}`; guessed = true; }
  // "tbsp honey": the thin 1 in front was missed.
  if (!numbered && /^(?:(?:tsp|tbsp|cup|can|handful|slice|clove)\s+(?!of\b)|(?:head|bunch) of )\p{L}/u.test(t)) { t = `${half && /^cup/.test(t) ? '½' : 1} ${t}`; guessed = true; }
  // "5 cup yogurt", next to a clean "1 cup": more than one would be cups, so this was ½ or ¼.
  if (!numbered && /^[2-9]\s+cup\s+\p{L}/u.test(t)) { t = t.replace(/^\d/, '½'); guessed = true; }

  const change = (re: RegExp, to: (m: RegExpExecArray) => string | null) => { const m = re.exec(t); const next = m && to(m); if (next) { t = next + t.slice(m!.index + m![0].length); guessed = true; } };
  change(new RegExp(`^%\\s*(?=${SPOON}\\b)`, 'i'), () => '½ ');
  change(new RegExp(`^(\\d)\\s?%\\s*(?=${SPOON}\\b)`, 'i'), (m) => `${m[1]}½ `);
  change(new RegExp(`^(?:[YVyv]|[lI])\\/?2\\s*(?=${SPOON}\\b)`), () => '1/2 ');
  // "v2 lemon", "Va tsp" and "w4 tsp" were ½ and ¼.
  change(/^(?:[vV]{1,2}|[wWyY])\/?([24])\s+(?=(\p{L}+))/u, (m) => (isUnit(m[2]!) || isFood(m[2]!) ? `1/${m[1]} ` : null));
  // "11/2 tsp" was "1 1/2 tsp": five and a half teaspoons is never written that way.
  change(/^([1-9])([13])\/([2348])\s+(?=\p{L})/u, (m) => (Number(m[2]) < Number(m[3]) ? `${m[1]} ${m[2]}/${m[3]} ` : null));
  // "12 cup" was "1/2 cup", and "112 cups" was "1 1/2 cups". Nobody writes twelve teaspoons.
  change(new RegExp(`^(12|13|14|23|34|18)\\s*(?=(?:cup|tsp|teaspoon|tbsp|tablespoon)\\b)`, 'i'), (m) => `${FRACTION[m[1]!]} `);
  change(new RegExp(`^([1-4])\\s?(12|13|14|23|34)\\s*(?=${SPOON}\\b)`, 'i'), (m) => `${m[1]} ${FRACTION[m[2]!]} `);
  // "2009 flour" and "200 9 flour" were "200 g flour".
  change(/^(\d{2,4})\s+9\s+(?=\p{L})/u, (m) => `${m[1]} g `);
  change(/^(\d{2,3}[05]|\d0)9\s+(?=(\p{L}+))/u, (m) => (isWord(normalize(m[2]!)) ? `${m[1]} g ` : null));
  // "2 tbsp olive oil == (": specks of the photo beside the text, read as signs and stray letters.
  t = t.replace(/^(Juice of|Zest of) (\d)(?=\p{L}{3})/iu, '$1 $2 ').replace(/\b(to taste)\b.*$/i, '$1');
  const listed = !numbered && (/^[\d½¼¾⅓⅔]/.test(t) || /^(?:juice|zest) of\b/i.test(t));
  for (let m = /^(.*\S)\s+(\S+)$/.exec(t); m && t.split(' ').length > 2; m = /^(.*\S)\s+(\S+)$/.exec(t)) {
    const [, rest, end] = m as unknown as [string, string, string];
    const sign = !/[\p{L}\p{N}%½¼¾⅓⅔]/u.test(end) && !/^[).!?…]+$/.test(end);
    if (!sign && !(listed && /^\p{L}{1,3}[.,]?$/u.test(end) && !/^oil$/i.test(end) && !(/^[cfgl]$/i.test(end) && /[\d°]$/.test(rest)) && !isWord(normalize(end).replace(/[^a-z]/g, '')))) break;
    t = rest;
  }

  // An amount, then something that is nearly one of the app's foods: "3 tbsp olive of", "1 tsp papaka".
  const food = /^((?:\d+(?:[ .]\d\/\d|\/\d|[.,]\d+)?|[½¼¾⅓⅔])\s*(?:(?:g|kg|ml|l|cl|oz|lb|cups?|tbsp|tsp|cans?|slices?|cloves?|handfuls?|pinch)\b)?\s*)([^,(]{4,30})(.*)$/i.exec(t);
  if (food && !numbered) { const near = nearestFood(food[2]!.trim()); if (near) { t = `${food[1]}${near}${food[3]}`; guessed = true; } }
  // An odd amount is left as it is, but shown for checking: "49 g parmesan", "27 cloves garlic".
  const odd = /^(\d+)\s*(g|ml|cloves?|tsp|tbsp)\b/i.exec(t);
  if (odd && !numbered && (/^(?:g|ml)$/i.test(odd[2]!) ? Number(odd[1]) > 12 && Number(odd[1]) % 5 > 0 && !USUAL.has(Number(odd[1])) : Number(odd[1]) > 12)) guessed = true;
  return { line: t.replace(/\s+/g, ' '), guessed };
}

export function repairText(text: string): Repaired {
  const unsure: string[] = [];
  // Where every plain "1 cup" was read well, a cup without a number had a fraction in front.
  const half = (text.match(/^\W{0,3}1\s?cup/gim) ?? []).length > 1;
  const lines = text.split('\n').map((raw) => {
    // The name of a recipe, marked by layout.ts.
    if (raw.startsWith('§ ')) return `§ ${repairLine(raw.slice(2)).line}`;
    const { line, guessed } = repairLine(raw, half);
    if (guessed) unsure.push(line);
    return line;
  });
  return { text: lines.join('\n'), unsure };
}

const lettersIn = (t: string) => normalize(t).split(/[^a-z]+/).filter((w) => w.length > 2);
/** How sure a line looks: the share of real words, plus a little for an amount with a unit. */
export const lineScore = (t: string) => { const w = lettersIn(t); return (w.length ? w.filter(isWord).length / w.length : 0) + (/^\W*[\d¼½¾⅓⅔⅛]+(?:[./]\d+)?\s*(?:g|kg|ml|l|cups?|tbsp|tsp|oz|lb)\b/i.test(t) ? 0.2 : 0); };
/** Real cooking words found. Near zero means the picture is sideways, or has no recipe. */
export const readScore = (rows: string[]): number => rows.reduce((n, r) => n + lettersIn(r).filter(isWord).length, 0);

function similar(a: string, b: string): number {
  const [x, y] = [a, b].map((t) => normalize(t).replace(/[^a-z0-9]/g, ''));
  if (!x || !y || Math.abs(x.length - y.length) > Math.max(x.length, y.length) * 0.35) return 0;
  const pairs = (t: string) => Array.from({ length: Math.max(1, t.length - 1) }, (_, i) => t.slice(i, i + 2));
  const left = pairs(y);
  const shared = pairs(x).filter((p) => { const i = left.indexOf(p); if (i < 0) return false; left.splice(i, 1); return true; }).length;
  return (2 * shared) / (x.length + y.length - 2 || 1);
}

/** Two readings of one picture, at different sizes, rarely make the same mistake. Takes the better version of each line. */
export function bestReading(a: string[], b: string[]): string[] {
  const [main, other] = readScore(a) >= readScore(b) ? [a, b] : [b, a];
  const used = new Set<number>();
  const out = main.map((row) => {
    let at = -1;
    let best = 0.6;
    other.forEach((r, i) => { const s = used.has(i) ? 0 : similar(row, r); if (s > best) { best = s; at = i; } });
    if (at < 0) return { row, at: -1 };
    used.add(at);
    return { row: lineScore(other[at]!) > lineScore(row) + 0.05 ? other[at]! : row, at };
  });
  // A line only the other reading saw goes back in after the line it followed there.
  other.forEach((r, i) => {
    if (used.has(i) || lineScore(r) < 0.8 || lettersIn(r).length < 1) return;
    if (out.some((o) => normalize(o.row).includes(normalize(r)) || similar(o.row, r) > 0.5)) return;
    let after = -1;
    out.forEach((o, k) => { if (o.at >= 0 && o.at < i) after = k; });
    out.splice(after + 1, 0, { row: r, at: i });
  });
  return out.map((o) => o.row);
}

export interface TiltedLine extends TextLine { words?: { x: number; y: number; w: number; h: number }[] }
/** A photo taken at a slight angle. Straightens the boxes, so words on one line are read as one line. */
export function straighten(lines: TiltedLine[]): TextLine[] {
  const slopes = lines.flatMap(({ words = [] }) => {
    const [a, b] = [words[0], words.at(-1)];
    if (!a || !b || words.length < 3) return [];
    const run = b.x + b.w / 2 - (a.x + a.w / 2);
    return run > 40 ? [(b.y + b.h / 2 - (a.y + a.h / 2)) / run] : [];
  }).sort((x, y) => x - y);
  const slope = slopes[Math.floor(slopes.length / 2)] ?? 0;
  if (slopes.length < 3 || Math.abs(slope) < 0.01 || Math.abs(slope) > 0.6) return lines.map(({ text, x, y, w, h }) => ({ text, x, y, w, h }));
  return lines.map(({ text, x, y, w, h, words = [] }) => {
    const tall = words.length ? words.map((o) => o.h).sort((a, b) => a - b)[Math.floor(words.length / 2)]! : h;
    return { text, x: x + slope * (y + h / 2), y: y + h / 2 - slope * (x + w / 2) - tall / 2, w, h: tall };
  });
}
