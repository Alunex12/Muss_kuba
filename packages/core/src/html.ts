/** Reads a web page into a tree. Knows nothing about recipes, and never fails: broken HTML gives the best tree it can. */
export interface El { tag: string; attrs: Record<string, string>; kids: (El | string)[] }

export const set = (t: string) => new Set(t.split(' '));
const VOID = set('area base br col embed hr img input link meta source track wbr');
/** What stands inside is text, whatever it looks like. */
const RAW = set('script style noscript svg template textarea');
/** Deeper than any real page, and shallow enough to walk through safely. */
const DEEPEST = 400;

export const isEl = (k: El | string): k is El => typeof k !== 'string';
/** All the text under a node. */
export const words = (k: El | string): string => (isEl(k) ? k.kids.map(words).join(' ') : k);

/** Where a tag ends. A ">" inside a quoted value doesn't count, unless the quotes don't add up. */
function endOf(html: string, from: number): number {
  const first = html.indexOf('>', from);
  for (let at = from; at - from < 20_000;) {
    const rest = /["'>]/g;
    rest.lastIndex = at;
    const m = rest.exec(html);
    if (!m) return first;
    if (m[0] === '>') return m.index;
    // Only a quote after "=" opens a value. Any other is a slip.
    if (!/=\s*$/.test(html.slice(Math.max(from, m.index - 8), m.index))) { at = m.index + 1; continue; }
    const close = html.indexOf(m[0], m.index + 1);
    if (close < 0) return first;
    at = close + 1;
  }
  return first;
}

function attrsOf(t: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, name, a, b, c] of t.matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) out[name!.toLowerCase()] ??= a ?? b ?? c ?? '';
  return out;
}

export function parseHtml(html: string): El {
  const root: El = { tag: '#root', attrs: {}, kids: [] };
  const open = [root];
  const add = (k: El | string) => { if (k !== '') open.at(-1)!.kids.push(k); };
  const last = html.lastIndexOf('>');
  let done = 0;
  let at = 0;
  for (;;) {
    at = html.indexOf('<', at);
    if (at < 0 || at > last) break;
    if (html.startsWith('<!--', at)) {
      add(html.slice(done, at));
      const end = html.indexOf('-->', at + 4);
      done = at = end < 0 ? html.length : end + 3;
      continue;
    }
    const name = /^<(\/?)([a-z][\w:-]*)|^<[!?]/i.exec(html.slice(at, at + 60));
    if (!name) { at += 1; continue; }
    const end = endOf(html, at + name[0].length);
    add(html.slice(done, at));
    const attrs = html.slice(at + name[0].length, end);
    done = at = end + 1;
    if (!name[2]) continue;
    const tag = name[2].toLowerCase();
    if (name[1]) {
      for (let i = open.length - 1; i > 0; i -= 1) if (open[i]!.tag === tag) { open.length = i; break; }
      continue;
    }
    if ((tag === 'li' || tag === 'p') && open.at(-1)!.tag === tag) open.pop();
    const el: El = { tag, attrs: attrsOf(attrs), kids: [] };
    add(el);
    if (VOID.has(tag)) continue;
    if (RAW.has(tag)) {
      const close = new RegExp(`</${tag}`, 'gi');
      close.lastIndex = at;
      const stop = close.exec(html)?.index ?? html.length;
      if (stop > at) el.kids.push(html.slice(at, stop));
      done = at = stop;
      continue;
    }
    if (open.length < DEEPEST) open.push(el);
  }
  add(html.slice(done));
  return root;
}

const entities: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°',
  eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù', oelig: 'œ', rsquo: '’', lsquo: '‘', hellip: '…', ndash: '–', mdash: '—',
};
export const decode = (t: string) => t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
  if (e[0] !== '#') return entities[e] ?? entities[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
