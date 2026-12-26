import { normalize } from './names.ts';
import { bestReading, lineScore, readScore } from './repair.ts';
import { arrange, type TextLine } from './scan.ts';

/**
 * Pictures that lay a recipe out as a grid: a photo of each food with its name and "(1 tbsp)" under it, and the dish at the end of the row.
 * Read left to right, that comes out as "Cucumber Soy sauce (1 sliced) (1 tbsp)". Here every label is put together first.
 */

/** Marks a row as the name of a recipe, found by where it stands in the picture. */
export const NAME_MARK = '§ ';

interface Label { lines: TextLine[]; x: number; y: number; r: number; b: number; text: string; h: number }
interface Cell extends Label { amount: string; name: string }

const QTY = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])(?:\\s*[-–]\\s*\\d+)?';
const UNIT = '(?:kg|g|gr|grams?|ml|cl|dl|l|cups?|tasses?|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|cloves?|gousses?|cans?|tins?|slices?|tranches?|handfuls?|poign[ée]es?|pinch(?:es)?|pinc[ée]es?|pints?|sticks?|bunch|sprigs?|heads?|scoops?|c\\.? ?[àa] ?[sc]\\.?|cs|cc)';
const HOW = '(?:(?:finely|thinly|roughly)\\s+)?(?:sliced|diced|chopped|crushed|minced|grated|halved|cubed|cooked|drained|shredded|peeled|mashed|toasted|melted|beaten|whole|large|medium|small|ripe|fresh|juiced|coup[ée]e?s?|hach[ée]e?s?|r[âa]p[ée]e?s?)';
const AMOUNT = new RegExp(`^(${QTY}\\s*(?:${UNIT}(?![\\p{L}]))?)\\.?\\s*,?\\s*(${HOW}(?:\\s*(?:,|and|&)?\\s*${HOW})*)?$`, 'iu');
const VAGUE = /^(?:to taste|a pinch|pinch|a handful|handful|a little|a dash|dash|a drizzle|drizzle|some|optional|au go[ûu]t|un peu)$/i;
const DISH = /\b(?:salad|salade|bowl|sauce|dip|dressing|soup|soupe|pasta|toast|sandwich|wrap|smoothie|juice|shake|curry|stew|marinade|omelette|pancakes?|parfait|tacos?|pizza|burger|cake|cookies|lassi)s?$/i;

/** "(i tbsp)" and "(l clove": only an amount can stand there. */
const mend = (t: string) => t.replace(/^\s*[([{]?\s*[iIlL|!]\s*(?=\p{L}{2})/u, (m) => (/[([{]/.test(m) || /\s$/.test(m) ? `${/[([{]/.test(m) ? '(' : ''}1 ` : m)).replace(/\s+/g, ' ').trim();
const bare = (t: string) => t.replace(/[()[\]{}]/g, ' ').replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/\b(clove|cup|tbsp|tsp|can|slice)(?=(?:crushed|sliced|chopped|minced|diced|grated)\b)/i, '$1 ').replace(/\s+/g, ' ').trim();

function amountOf(t: string): string | null {
  // "(1 0z)", "(102)" and "(1 tosp)" are "1 oz" and "1 tbsp". "(tsp)" lost its thin 1.
  const plain = bare(mend(t.replace(/(\d\s?)0[zZ]\b/, '$1 oz'))).replace(/^(\d)\s?0[2z]$/i, (all, n: string) => (/[([{]/.test(t) ? `${n} oz` : all)).replace(/\b(?:tosp|thsp|tbap|tbep|tbsn)\b/i, 'tbsp')
    .replace(new RegExp(`^(?=(?:tsp|tbsp|clove|cup|slice|handful|pinch|can|oz)\\b)`, 'i'), /[([{]/.test(t) ? '1 ' : '');
  if (VAGUE.test(plain)) return plain;
  return AMOUNT.test(plain) ? plain : null;
}

/** Lines that stand right under each other, centered or flush, belong to one label. */
function labelsOf(lines: TextLine[]): Label[] {
  const open: TextLine[][] = [];
  for (const l of [...lines].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))) {
    const mine = open.filter((s) => {
      const p = s.at(-1)!;
      const size = Math.min(p.h, l.h);
      const down = l.y + l.h / 2 - (p.y + p.h / 2);
      const over = Math.min(p.x + p.w, l.x + l.w) - Math.max(p.x, l.x);
      return down > size * 0.45 && down < size * 1.95 && over > Math.min(p.w, l.w) * 0.55 && Math.max(p.h, l.h) < size * 1.9;
    }).sort((a, b) => Math.abs(a.at(-1)!.x + a.at(-1)!.w / 2 - l.x - l.w / 2) - Math.abs(b.at(-1)!.x + b.at(-1)!.w / 2 - l.x - l.w / 2))[0];
    // After "(1 tbsp)" the label is complete, unless the bracket is still open: "(1 clove" / "crushed)".
    const text = mine?.map((m) => m.text).join(' ') ?? '';
    if (mine && !(/\)\s*$/.test(text) && !/^\s*\(/.test(l.text) && amountOf(mine.at(-1)!.text))) mine.push(l); else open.push([l]);
  }
  return open.map((s) => ({
    lines: s, x: Math.min(...s.map((l) => l.x)), y: Math.min(...s.map((l) => l.y)), r: Math.max(...s.map((l) => l.x + l.w)), b: Math.max(...s.map((l) => l.y + l.h)),
    text: s.map((l) => l.text.trim()).join(' ').replace(/\s+/g, ' '), h: Math.max(...s.map((l) => l.h)),
  }));
}

function cellOf(label: Label): Cell | null {
  if (label.lines.length > 5) return null;
  const parts = label.lines.map((l) => mend(l.text));
  const all = parts.join(' ');
  const named = (name: string, amount: string | null): Cell | null => {
    const n = name.replace(/^[^\p{L}]+|[^\p{L})]+$/gu, '').trim();
    return amount && n.length > 1 && n.split(' ').length <= 6 ? { ...label, amount, name: n } : null;
  };
  // "Garlic (1 clove crushed)", over any number of lines.
  const round = /^([^(]+?)\s*[([{]\s*([^)]+?)[)\]}]?$/.exec(all);
  if (round) { const c = named(round[1]!, amountOf(round[2]!)); if (c) return c; }
  for (let i = 1; i < parts.length; i += 1) {
    const [top, rest] = [parts.slice(0, i).join(' '), parts.slice(i).join(' ')];
    const c = named(top, amountOf(rest)) ?? named(rest, amountOf(top));
    if (c) return c;
  }
  return null;
}

/** "Cucumber" and "1 sliced" become "1 cucumber, sliced". */
function lineOf({ amount, name }: Cell): string {
  const m = AMOUNT.exec(amount);
  const low = /^\p{Lu}\p{Ll}/u.test(name) || name === name.toUpperCase() ? name.toLowerCase() : name;
  return m ? `${m[1]!.trim()} ${low}${m[2] ? `, ${m[2].toLowerCase()}` : ''}` : low;
}

const share = (a: { y: number; b: number }, b: { y: number; b: number }) => (Math.min(a.b, b.b) - Math.max(a.y, b.y)) / Math.min(a.b - a.y, b.b - b.y);
const across = (a: Label, b: Label) => (Math.min(a.r, b.r) - Math.max(a.x, b.x)) / Math.min(a.r - a.x, b.r - b.x);
const words = (t: string) => t.split(' ').length;
const tidy = (t: string) => t.replace(/^[^\p{L}\d]+|[^\p{L}\d)!]+$/gu, '').trim();

/** The rows of a picture laid out as a grid, or null when it is ordinary text. */
export function readGrid(all: TextLine[]): string[] | null {
  // "+" and "=" between the photos.
  const lines = all.filter((l) => l.h > 0 && /[\p{L}\d]/u.test(l.text) && (AMOUNT.test(bare(l.text)) || amountOf(l.text) || lineScore(l.text) > 0 || /(?:^|[^\p{L}])\p{L}{4,}/u.test(l.text) || /\d.*\p{L}|\p{L}{3}/u.test(l.text)));
  const labels = labelsOf(lines);
  const cells: Cell[] = [];
  const others: Label[] = [];
  for (const l of labels) { const c = cellOf(l); if (c) cells.push(c); else others.push(l); }
  if (cells.length < 4) return null;

  const bands: { cells: Cell[]; y: number; b: number }[] = [];
  for (const c of cells.sort((a, b) => a.y - b.y)) {
    const band = bands.find((k) => share(k, c) > 0.4);
    if (band) { band.cells.push(c); band.b = Math.max(band.b, c.b); } else bands.push({ cells: [c], y: c.y, b: c.b });
  }
  // Side by side is what makes it a grid. A list with the amounts underneath reads fine from top to bottom.
  if (cells.length - bands.filter((k) => k.cells.length === 1).length < cells.length * 0.6 || !bands.some((k) => k.cells.length > 1)) return null;

  const first = bands[0]!;
  const head: Label[] = [];
  const foot: Label[] = [];
  const beside = bands.map(() => [] as Label[]);
  const above = bands.map(() => [] as Label[]);
  for (const o of others) {
    const mid = (o.y + o.b) / 2;
    const size = Math.min(o.h, first.cells[0]!.h);
    const at = bands.findIndex((k) => share(k, o) > 0.25 || (mid > k.y - size && mid < k.b + size));
    if (at >= 0 && words(o.text) <= 9) { beside[at]!.push(o); continue; }
    const next = bands.findIndex((k) => k.y >= mid);
    if (next < 0) foot.push(o); else if (next === 0) head.push(o); else above[next]!.push(o);
  }

  // Each recipe is a column with its name on top.
  const columns: Cell[][] = [];
  for (const c of cells) { const col = columns.find((k) => across(k[0]!, c) > 0.4); if (col) col.push(c); else columns.push([c]); }
  const tops: (Label | undefined)[] = columns.map((col) => head.filter((o) => across(o, col[0]!) > 0.5 && o.r - o.x < (Math.max(...cells.map((c) => c.r)) - Math.min(...cells.map((c) => c.x))) * 0.6).sort((a, b) => b.y - a.y)[0]);
  if (bands.length > 1 && columns.length > 1 && beside.every((b) => !b.length) && tops.every(Boolean) && new Set(tops).size === columns.length && columns.every((c) => c.length > 1)) {
    return [...arrange(head.filter((o) => !tops.includes(o)).flatMap((o) => o.lines)),
      ...columns.map((c, i) => ({ c, i })).sort((a, b) => a.c[0]!.x - b.c[0]!.x).flatMap(({ c, i }) => [NAME_MARK + tidy(tops[i]!.text), ...c.map(lineOf)]),
      ...arrange(foot.flatMap((o) => o.lines))];
  }

  const names: (Label | undefined)[] = bands.map((band, i) => {
    const right = Math.max(...band.cells.map((c) => c.r));
    const left = Math.min(...band.cells.map((c) => c.x));
    const usual = Math.max(...band.cells.flatMap((c) => c.lines.map((l) => l.h)));
    const best = beside[i]!.map((o) => ({ o, score: (DISH.test(tidy(o.text)) && words(o.text) > 1 ? 3 : 0) + (o.x >= right ? 2 : 0) + (o.r <= left ? 1 : 0) + (o.h > usual * 1.25 ? 1 : 0) }))
      .sort((a, b) => b.score - a.score)[0];
    if (!best || best.score <= 0) return undefined;
    // A name over two lines, set further apart than usual.
    const parts = beside[i]!.filter((o) => o === best.o || (o.x >= right && across(o, best.o) > 0.5 && !/[([{]/.test(o.text) && lineScore(o.text) > 0.3 && Math.min(Math.abs(o.y - best.o.b), Math.abs(best.o.y - o.b)) < usual * 1.6)).sort((x, y) => x.y - y.y);
    const text = parts.map((o) => o.text).join(' ');
    if (!/\p{L}{2,}\P{L}+\p{L}{3,}/u.test(text) || /[([{]/.test(text)) return undefined;
    beside[i] = beside[i]!.filter((o) => !parts.includes(o));
    return { ...best.o, text };
  });
  // Names over the rows instead: the first row's is the lowest line of the heading.
  if (!names.some(Boolean) && bands.length > 1 && above.slice(1).every((a) => a.some((o) => words(o.text) <= 8))) {
    bands.forEach((_, i) => {
      const from = i ? above[i]! : head;
      const n = from.filter((o) => words(o.text) <= 8).sort((a, b) => b.y - a.y)[0];
      if (n && (i || head.length > 1 || bands.length > 1)) { names[i] = n; from.splice(from.indexOf(n), 1); }
    });
  }
  // "Cucumber" at the start of every row: each row is a dish of its own, also where its name couldn't be read.
  const starts = bands.map((k) => normalize([...k.cells].sort((a, b) => a.x - b.x)[0]!.name));
  const again = bands.length > 1 && starts.filter((n) => n === starts[0]).length > bands.length / 2;
  const several = names.filter(Boolean).length > 1 || again;
  const topic = tidy(head.filter((o) => DISH.test(tidy(o.text))).sort((a, b) => b.h - a.h)[0]?.text ?? 'Recipe').replace(/[^\p{L}\s’'-]+/gu, ' ').replace(/^\W*(?:build|make|create)\s?your\s+(?:own\s+)?/i, '').replace(/\s+/g, ' ').trim();
  const out = arrange(head.flatMap((o) => o.lines));
  if (!several && names.some(Boolean)) out.unshift(tidy(names.find(Boolean)!.text));
  bands.forEach((band, i) => {
    // Long text between two rows is how to make the one above it.
    out.push(...arrange(above[i]!.flatMap((o) => o.lines)));
    if (several && (names[i] || again)) out.push(NAME_MARK + (names[i] ? tidy(names[i]!.text) : `${topic} ${i + 1}`));
    // "Salt" in the grid without an amount is an ingredient too.
    const loose = beside[i]!.filter((o) => o !== names[i] && /\p{L}{4,}/u.test(o.text) && (o.x < Math.max(...band.cells.map((c) => c.r)) || lineScore(o.text) > 0.9));
    out.push(...[...band.cells, ...loose].sort((a, b) => a.x - b.x).map((c) => ('name' in c ? lineOf(c as Cell) : tidy(c.text))));
  });
  return [...out, ...arrange(foot.flatMap((o) => o.lines))];
}

export interface WordLine extends TextLine { parts?: (TextLine)[] }
/** Two labels side by side are sometimes read as one line. A gap much wider than a space takes them apart. */
export function splitWide(lines: WordLine[]): TextLine[] {
  return lines.flatMap((l) => {
    const parts = [...(l.parts ?? [])].sort((a, b) => a.x - b.x);
    if (parts.length < 2) return [l];
    const out: TextLine[] = [];
    for (const p of parts) {
      const last = out.at(-1);
      if (last && p.x - (last.x + last.w) < l.h * 1.5) { last.text += ` ${p.text}`; last.w = p.x + p.w - last.x; } else out.push({ ...p, y: l.y, h: l.h });
    }
    return out.length > 1 ? out : [l];
  });
}

export function layout(lines: TextLine[]): string[] { return readGrid(lines) ?? arrange(lines); }

/** Two readings of the same picture, box by box. What one of them missed comes from the other, and the better reading of each label stays. */
export function mergeReadings(a: TextLine[], b: TextLine[]): TextLine[] {
  const good = (l: TextLine) => lineScore(l.text) + (amountOf(l.text) ? 1 : 0);
  const out = [...a];
  for (const l of b) {
    if (!/[\p{L}\d]/u.test(l.text)) continue;
    const on = out.filter((o) => {
      const w = Math.min(o.x + o.w, l.x + l.w) - Math.max(o.x, l.x);
      const h = Math.min(o.y + o.h, l.y + l.h) - Math.max(o.y, l.y);
      return w > Math.min(o.w, l.w) * 0.4 && h > Math.min(o.h, l.h) * 0.5;
    });
    if (!on.length) { if (good(l) > 0) out.push(l); continue; }
    const sum = on.reduce((n, o) => n + good(o), 0) / on.length;
    const letters = on.reduce((n, o) => n + o.text.length, 0);
    if (good(l) > sum + 0.05 && l.text.length > letters * 0.6) { for (const o of on) out.splice(out.indexOf(o), 1); out.push(l); }
  }
  return out;
}

/** Rows from two readings of one picture. `b` was read at `scale` times the size of `a`. */
export function rowsFromTwo(a: TextLine[], b: TextLine[], scale = 1): string[] {
  const same = b.map((l) => ({ ...l, x: l.x / scale, y: l.y / scale, w: l.w / scale, h: l.h / scale }));
  return readGrid(mergeReadings(a, same)) ?? betterOf(layout(a), layout(b));
}

const inGrid = (rows: string[]) => rows.some((r) => r.startsWith(NAME_MARK));
const listed = (rows: string[]) => rows.filter((r) => r.startsWith(NAME_MARK) || /^[\d¼½¾⅓⅔⅛]/.test(r)).length;
/** The better of two readings. Readings of a grid are kept whole: the same "1 cucumber, sliced" stands in every recipe. */
export function betterOf(a: string[], b: string[]): string[] {
  if (!inGrid(a) && !inGrid(b)) return bestReading(a, b);
  const score = (r: string[]) => listed(r) * 3 + readScore(r);
  return score(b) > score(a) ? b : a;
}
