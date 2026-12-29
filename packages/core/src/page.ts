import { lineScore } from './repair.ts';
import { AMOUNT_FIRST, AMOUNT_ONLY, isPartName, type TextLine } from './scan.ts';

/**
 * Puts the loose boxes of a text reader back in the order a person reads them: posters with panels side by side, cookbook pages with
 * columns, a list next to its picture. Works on positions and sizes only.
 *
 *   boxes -> lines (pieces of one line) -> blocks (a paragraph or a list) -> panels (a heading with what stands under it) -> order
 */

/** Marks a row as the name of a recipe, found by where it stands in the picture. */
export const NAME_MARK = '§ ';

interface Block { lines: TextLine[]; x: number; y: number; r: number; b: number }

const mid = (l: TextLine) => l.y + l.h / 2;
const words = (t: string) => t.trim().split(/\s+/).length;
const median = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 0;
const caps = (t: string) => { const l = t.replace(/[^\p{L}]/gu, ''); return l.length > 2 && l === l.toUpperCase() && l !== l.toLowerCase(); };
const NUMBER = /^\W{0,2}(\d{1,2})\s*(?:[.):]\s*|(?=\p{Lu}{3}))(?=\p{L})/u;
const numberOf = (t: string) => { const m = NUMBER.exec(t); return m && !AMOUNT_FIRST.test(t) ? Number(m[1]) : null; };
/** "1. MELT THE GUM BASE", "TIPS", "DRESSING". */
const isHeading = (t: string) => words(t) <= 8 && caps(t) && !AMOUNT_FIRST.test(t.replace(/^\W+/, ''));
const TIPS = /^\W*(?:\p{L}\W+)?(?:pro\s+|chef['’]?s\s+)?(?:tips?|notes?|astuces?|conseils?)\W*$/iu;

const isItem = (t: string) => /^\s*[•·●▪*]/.test(t) || AMOUNT_FIRST.test(t.replace(/^[^\p{L}\d¼½¾⅓⅔⅛]+/u, ''));

/** "200 g yogurt / 2 cloves garlic / 1 lemon", and not a sentence that happens to wrap before an amount. */
const isList = (body: TextLine[]) => { const item = (l: TextLine) => isItem(l.text) || (/^\W*\d+\s+\p{L}/u.test(l.text) && numberOf(l.text) === null); return item(body[0]!) && body.filter(item).length >= 2; };

/** Food photos are full of shapes that look like letters: "Vy A â", "(vig, 2, as". Real text has a real word or an amount in it. */
const isSpeck = (t: string) => {
  if (!/[\p{L}\d¼½¾⅓⅔⅛]/u.test(t)) return true;
  if (lineScore(t) > 0 || AMOUNT_ONLY.test(t.trim()) || AMOUNT_FIRST.test(t) || /^\W*\d{1,2}\W*$/.test(t) || /^\p{Lu}*[AEIOUY]\p{Lu}*$/u.test(t.trim()) && t.trim().length >= 3) return false;
  const w = t.match(/[\p{L}’']+/gu) ?? [];
  return !w.some((x) => x.length >= 4 && /[aeiouyàâéèêëîïôùûœ]/i.test(x)) || w.filter((x) => x.length >= 4).length < w.length * 0.34;
};

const box = (lines: TextLine[]): Block => ({ lines, x: Math.min(...lines.map((l) => l.x)), y: Math.min(...lines.map((l) => l.y)), r: Math.max(...lines.map((l) => l.x + l.w)), b: Math.max(...lines.map((l) => l.y + l.h)) });
const joined = (...b: Block[]) => box(b.flatMap((k) => k.lines));
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/** A line that was returned in pieces: "200 g" and "flour", "Butter" and "– 3 tbsp", "BUBBLE" and "GUM". */
function wholeLines(all: TextLine[]): TextLine[] {
  const out: TextLine[] = [];
  for (const l of [...all].sort((a, b) => a.x - b.x)) {
    const left = out.filter((o) => Math.abs(mid(o) - mid(l)) < Math.min(o.h, l.h) * 0.5 && Math.max(o.h, l.h) < Math.min(o.h, l.h) * 1.9 && l.x > o.x).sort((a, b) => b.x + b.w - (a.x + a.w))[0];
    if (left) {
      const h = Math.min(left.h, l.h);
      const gap = l.x - (left.x + left.w);
      const [a, b] = [left.text.trim(), l.text.trim()];
      const between = all.some((o) => o !== l && o.x >= left.x + left.w && o.x + o.w < l.x + h && Math.abs(mid(o) - mid(l)) < h);
      const table = !between && gap < h * 14 && ((AMOUNT_ONLY.test(a) && !/^\W*\d/.test(b)) || (/\p{L}{3}/u.test(a) && !/\d/.test(a) && AMOUNT_ONLY.test(b.replace(/^[\s\-–—:.…]+/, '')) && /\p{L}/u.test(b)));
      // Two points of two lists, however close.
      const apart = /^\s*[•·●▪]/.test(b) || (isItem(a) && isItem(b));
      if (!apart && gap > -h && (gap < h * 0.8 || table)) {
        left.text = `${a}${table && AMOUNT_ONLY.test(b.replace(/^[\s\-–—:.…]+/, '')) && !/^\s*[-–—:]/.test(b) ? ' –' : ''} ${b}`;
        const top = Math.min(left.y, l.y);
        left.h = Math.max(left.y + left.h, l.y + l.h) - top; left.y = top; left.w = l.x + l.w - left.x;
        continue;
      }
    }
    out.push({ ...l });
  }
  return out;
}

/** Lines right under each other, flush or centered, with even spacing and about the same size. */
function blocksOf(lines: TextLine[]): Block[] {
  const open: TextLine[][] = [];
  for (const l of [...lines].sort((a, b) => mid(a) - mid(b))) {
    let best: TextLine[] | null = null;
    let least = Infinity;
    for (const s of open) {
      const p = s.at(-1)!;
      const size = Math.min(p.h, l.h);
      const gap = l.y - (p.y + p.h);
      const flush = Math.abs(l.x - s[0]!.x) < size * 1.7 || Math.abs(l.x - p.x) < size * 0.8;
      const over = overlap(p.x, p.x + p.w, l.x, l.x + l.w);
      const centered = over > Math.min(p.w, l.w) * 0.8 && Math.abs(p.x + p.w / 2 - l.x - l.w / 2) < size * 1.2;
      if (mid(l) - mid(p) < size * 0.5 || Math.max(p.h, l.h) > size * 1.7 || !(flush && over > 0 || centered)) continue;
      // Lists are often set wide, so their lines may stand further apart.
      if (gap > size * (flush ? (isItem(p.text) && isItem(l.text) ? 2.4 : 1.25) : 0.9)) continue;
      // More space than between the lines before it: a new paragraph, or the next name.
      const q = s.at(-2);
      if (q && gap > size * 0.9 && gap > (p.y - (q.y + q.h)) * 1.8 && !(isItem(p.text) && isItem(l.text))) continue;
      // A heading, or the next numbered step, starts a block of its own.
      if ((isHeading(l.text) && !(isHeading(p.text) && numberOf(l.text) === null)) || numberOf(l.text) !== null || TIPS.test(l.text)) continue;
      if (gap < least) { least = gap; best = s; }
    }
    if (best) best.push(l); else open.push([l]);
  }
  return open.map(box);
}

/** A heading goes with the text under it, also when there is a photo in between. */
function panelsOf(blocks: Block[]): Block[] {
  const page = box(blocks.flatMap((b) => b.lines));
  let all = [...blocks].sort((a, b) => a.y - b.y);
  for (const h of [...all].reverse()) {
    if (!all.includes(h) || h.lines.length > 2 || !(h.lines.every((l) => isHeading(l.text)) || (numberOf(h.lines[0]!.text) !== null && words(h.lines[0]!.text) <= 6 && !/[.!]$/.test(h.lines.at(-1)!.text.trim())))) continue;
    const w = h.r - h.x;
    const under = all.filter((o) => o !== h && o.y >= h.b - h.lines[0]!.h * 0.3 && overlap(h.x, h.r, o.x, o.r) > Math.min(w, o.r - o.x) * 0.1).sort((a, b) => a.y - b.y);
    const body = under[0];
    if (!body || body.y - h.b > Math.max((page.b - page.y) * 0.4, h.lines[0]!.h * 14) || isHeading(body.lines[0]!.text) || numberOf(body.lines[0]!.text) !== null) continue;
    const size = median(h.lines.map((l) => l.h));
    // A wide heading over two columns belongs to both, so it stays on its own.
    if (under.some((o) => o !== body && overlap(o.y, o.b, body.y, body.b) > 0) || Math.abs(h.x - body.x) > size * 4 || size > body.lines[0]!.h * 1.7) continue;
    all = all.filter((o) => o !== h && o !== body);
    all.push(joined(h, body));
  }
  return all;
}

const amounts = (b: Block[]) => { const l = b.flatMap((k) => k.lines); return l.filter((x) => AMOUNT_FIRST.test(x.text.replace(/^[^\p{L}\d¼½¾⅓⅔⅛]+/u, ''))).length / (l.length || 1); };

/** Rows of panels are read row by row. Columns that run on beside each other are read one after the other. */
function inOrder(blocks: Block[]): Block[] {
  if (blocks.length < 2) return blocks;
  const rows: Block[][] = [];
  let end = -Infinity;
  for (const b of [...blocks].sort((p, q) => p.y - q.y)) {
    if (rows.length && end - b.y > Math.min(b.lines[0]!.h, b.b - b.y) * 0.35) rows.at(-1)!.push(b); else rows.push([b]);
    end = Math.max(end, b.b);
  }
  const columnsOf = (list: Block[]): Block[][] => {
    const cols: Block[][] = [];
    let edge = -Infinity;
    for (const b of [...list].sort((p, q) => p.x - q.x)) { if (cols.length && b.x < edge) cols.at(-1)!.push(b); else cols.push([b]); edge = Math.max(edge, b.r); }
    return cols;
  };
  if (rows.length > 1) {
    const out: Block[] = [];
    for (let i = 0; i < rows.length;) {
      // As many rows as share one gutter.
      let j = i;
      let run: Block[] = [];
      const big = (r: Block[]) => r.length === 1 && r[0]!.lines.length === 1 && rows[j + 1] && rows[j + 1]!.length > 1 && r[0]!.lines[0]!.h > median(run.flatMap((b) => b.lines.map((l) => l.h))) * 1.25;
      // A large name over the next lists starts something new, also when it is short.
      while (j < rows.length && !(j > i && run.length > 1 && big(rows[j]!)) && columnsOf([...run, ...rows[j]!]).length > 1) { run = [...run, ...rows[j]!]; j += 1; }
      while (j > i && rows[j - 1]!.length < 2 && j - i > 1 && columnsOf(rows[j - 1]!).length < 2 && rows.slice(i, j).filter((r) => r.length > 1).length < 1) j -= 1;
      // "METHOD" under two short lists belongs to what follows.
      while (j > i + 1 && j < rows.length && rows[j - 1]!.length === 1 && rows[j - 1]![0]!.lines.length === 1 && (isHeading(rows[j - 1]![0]!.lines[0]!.text) || isPartName(rows[j - 1]![0]!.lines[0]!.text))) j -= 1;
      const pairs = rows.slice(i, j).filter((r) => columnsOf(r).length > 1);
      if (j - i < 2 || !pairs.length) { out.push(...(rows[i]!.length === blocks.length ? rows[i]! : inOrder(rows[i]!))); i += 1; continue; }
      const cols = columnsOf(rows.slice(i, j).flat());
      const level = pairs.every((r) => Math.max(...columnsOf(r).map((c) => Math.min(...c.map((b) => b.y)))) - Math.min(...columnsOf(r).map((c) => Math.min(...c.map((b) => b.y)))) < r[0]!.lines[0]!.h * 1.5);
      const lists = cols.map(amounts);
      // Cards with their own name, list and steps are read whole. Panels and labels each stand for one thing.
      const own = (b: Block) => isHeading(b.lines[0]!.text) || numberOf(b.lines[0]!.text) !== null || TIPS.test(b.lines[0]!.text) || (b.lines.length <= 2 && words(b.lines[0]!.text) <= 4);
      const panels = pairs.length > 1 && level && rows.slice(i, j).flat().every(own) && !(Math.max(...lists) > 0.6 && Math.min(...lists) < Math.max(...lists) - 0.4);
      if (panels) for (const r of rows.slice(i, j)) out.push(...inOrder(r)); else for (const c of cols) out.push(...inOrder(c));
      i = j;
    }
    return out;
  }
  const cols = columnsOf(blocks);
  if (cols.length > 1) return cols.flatMap(inOrder);
  // Something reaches into both sides: take the top one off and look again.
  const [top, ...rest] = [...blocks].sort((a, b) => a.y - b.y);
  return [top!, ...inOrder(rest)];
}

/** Steps with numbers go by their numbers, whatever the layout. */
function byNumber(blocks: Block[]): Block[] {
  const at = blocks.flatMap((b, i) => { const n = numberOf(b.lines[0]!.text); return n === null ? [] : [{ i, n }]; });
  const list = at.map((a) => a.n).sort((a, b) => a - b);
  if (at.length < 3 || new Set(list).size !== list.length || list.at(-1)! - list[0]! > list.length + 1) return blocks;
  const out = [...blocks];
  const sorted = [...at].sort((a, b) => a.n - b.n);
  at.forEach((a, k) => { out[a.i] = blocks[sorted[k]!.i]!; });
  return out;
}

const text = (lines: TextLine[]) => lines.map((l) => l.text.trim()).join(' ').replace(/(\p{L})- (?=\p{Ll})/gu, '$1-').replace(/\s+/g, ' ');

export function readPage(all: TextLine[]): string[] {
  const real = all.filter((l) => l.h > 0 && !isSpeck(l.text));
  // A short last line, "dry.", belongs to the text right above it.
  const ends = all.filter((l) => l.h > 0 && !real.includes(l) && /^[\p{L}\d(°][\p{L}\s\d°]*[.,!)]{0,2}$/u.test(l.text.trim()) && real.some((o) => Math.abs(o.x - l.x) < l.h && Math.max(o.h, l.h) < Math.min(o.h, l.h) * 1.6 && l.y - (o.y + o.h) > -l.h * 0.5 && l.y - (o.y + o.h) < l.h));
  const lines = wholeLines([...real, ...ends]);
  if (lines.length < 2) return lines.map((l) => l.text.trim());
  const blocks = byNumber(inOrder(panelsOf(blocksOf(lines))));

  const usual = median(lines.map((l) => l.h));
  interface Out { text: string; h: number; amount: boolean; first: boolean }
  const rows: Out[] = blocks.flatMap(({ lines: [head, ...body] }) => {
    const row = (l: TextLine, first = false): Out => ({ text: l.text.trim(), h: l.h, amount: AMOUNT_FIRST.test(l.text.replace(/^[^\p{L}\d¼½¾⅓⅔⅛]+/u, '')) || /(?:cup|tbsp|tsp)s?\b/i.test(l.text), first });
    const plain = { h: 0, amount: false, first: false };
    if (TIPS.test(head!.text)) return [{ text: 'Tips:', ...plain }, ...items(body).map((t) => ({ text: t, ...plain })), { text: 'End of tips:', ...plain }];
    const n = numberOf(head!.text);
    const all = text(body);
    // "4. INCORPORATE POWDERED SUGAR" over a sentence: the sentence is the step, the heading says the same again.
    if (n !== null && body.length && !isList(body) && words(all) >= 4) {
      const wrapped = !isHeading(head!.text) && words(head!.text) > 4;
      return [{ text: `${n}. ${wrapped ? `${head!.text.replace(NUMBER, '').trim()} ` : ''}${all}`, ...plain }];
    }
    return [row(head!, true), ...body.map((l) => row(l))];
  });

  // A name over two lines in different sizes: "HOMEMADE" / "BUBBLE GUM".
  const [one, two] = rows;
  if (one && two && one.first && two.first && !one.amount && !two.amount && words(one.text) <= 2 && words(two.text) <= 4 && one.h > usual * 1.2 && two.h > usual * 1.2 && [one, two].every((r) => /^[\p{L}’'&\s-]+$/u.test(r.text) && !isPartName(r.text)) && rows.slice(2).some((r) => r.amount || isPartName(r.text))) rows.splice(0, 2, { ...two, text: caps(one.text) === caps(two.text) ? `${one.text} ${two.text}` : `${one.text} ${two.text}`.toLowerCase() });

  // Names stand out by their size or their number, and each has its own list under it.
  const could = rows.map((r, i) => {
    const t = r.text.replace(/^\W*\d{1,2}[.)]?\s+(?=\p{L})/u, '');
    return { i, h: r.h, t, ok: r.first && !r.amount && words(t) <= 8 && t.length > 4 && !isPartName(t) && (r.h > usual * 1.25 || (t !== r.text && caps(t))) };
  }).filter((c) => c.ok);
  const names = could.filter((c, k) => {
    const next = could[k + 1]?.i ?? rows.length;
    return rows.slice(c.i + 1, next).filter((r) => r.amount).length >= 2;
  });
  const size = median(names.map((c) => c.h));
  const sure = new Map(names.filter((c) => Math.abs(c.h - size) < size * 0.35).map((c) => [c.i, c.t]));
  // Next to clear names, a smaller one counts too when it stands right on top of its own list.
  if (sure.size > 1) rows.forEach((r, i) => {
    if (r.first && !sure.has(i) && !r.amount && /^\p{Lu}/u.test(r.text) && words(r.text) <= 8 && !/[.,:;!?]$/.test(r.text) && !isPartName(r.text) && rows.slice(i + 1, i + 4).filter((x) => x.amount).length >= 2) sure.set(i, r.text);
  });
  return rows.map((r, i) => (sure.size > 1 && sure.has(i) ? NAME_MARK + sure.get(i) : r.text));
}

/** The points of a list, with their wrapped lines put back together. */
function items(lines: TextLine[]): string[] {
  const out: string[] = [];
  const left = Math.min(...lines.map((l) => l.x));
  for (const l of lines) {
    const t = l.text.trim();
    const starts = /^[•·●▪*+.\-–—]/.test(t) || (/^\p{Lu}/u.test(t) && (!out.length || /[.!?]$/.test(out.at(-1)!) || l.x - left < l.h * 0.3));
    if (out.length && !starts) out[out.length - 1] += ` ${t}`; else out.push(t.replace(/^[•·●▪*+.\-–—\s]+/, ''));
  }
  return out.map((t) => t.replace(/(\p{L})- (?=\p{Ll})/gu, '$1-'));
}
