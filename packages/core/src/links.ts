import { cleanPage, linesOf } from './clean.ts';
import { decode, isEl, parseHtml, type El } from './html.ts';
import { emptyDraft, matchIngredient, tidyDraft, type Draft } from './import.ts';
import { sectionName, withoutPraise } from './lines.ts';
import { AMOUNT_ONLY, COMPONENT, INGREDIENTS, scanText, STEPS } from './scan.ts';
import type { Cuisine, Ingredient, Meal, Video } from './types.ts';
import { playerIn, videoFromNode } from './video.ts';

export const mealTypes: Meal[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert', 'Soup', 'Salad', 'Side dish', 'Drink'];
export const cuisines: Cuisine[] = ['Italian', 'Middle Eastern', 'Indian', 'East Asian', 'Mexican', 'French', 'Greek', 'American', 'Other'];

export type Platform = 'instagram' | 'tiktok' | 'pinterest' | 'web';
export const platformNames: Record<Platform, string> = { instagram: 'Instagram', tiktok: 'TikTok', pinterest: 'Pinterest', web: 'the site' };

/** Accepts "tiktok.com/..." without https, and refuses anything that isn't a web address. */
export function cleanLink(raw: string): string | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

export function platformOf(url: string): Platform {
  const host = new URL(url).hostname.toLowerCase();
  const is = (d: string) => host === d || host.endsWith(`.${d}`);
  return is('instagram.com') || is('instagr.am') ? 'instagram' : is('tiktok.com') ? 'tiktok' : is('pin.it') || /(^|\.)pinterest\.[a-z.]{2,6}$/.test(host) ? 'pinterest' : 'web';
}

/** Addresses as people write them: "www.site.com", "site.com/recipes/pancakes". Endings are listed, so "mix.Then add" isn't one. */
const SITE = '(?:[a-z0-9-]+\\.)+(?:com|net|org|co|io|me|info|tv|app|blog|food|recipes|kitchen|cooking|restaurant|cafe|uk|us|ca|au|nz|ie|in|fr|be|ch|de|at|it|es|pt|nl|se|no|dk|fi|pl|gr|tr|eg|ma|dz|tn|lb|jo|sa|ae|qa|kw|ly|gl)';
const BARE = new RegExp(`(?<![\\p{L}\\d@._/-])(?:www\\.[a-z0-9-]+(?:\\.[a-z0-9-]+)+(?:/[^\\s<>"'،]*)?|${SITE}/[^\\s<>"'،]+)`, 'iu');
/** Apps share text such as "Look at this! https://vm.tiktok.com/abc/". Finds the link, with or without https, and keeps the rest. */
export function splitShared(text: string): { url: string | null; rest: string } {
  const raw = /https?:\/\/[^\s<>"'،]+/i.exec(text)?.[0] ?? BARE.exec(text)?.[0] ?? (new RegExp(`^${SITE}$`, 'i').test(text.trim()) ? text.trim() : undefined);
  // A bracket at the end belongs to the address when it was opened there: "/Pancake_(dish)".
  const end = raw?.replace(/[.,!?؟؛;:\]»”*]+$/, '');
  const count = (t: string, c: string) => t.split(c).length;
  let found = end;
  while (found?.endsWith(')') && count(found, ')') > count(found, '(')) found = found.slice(0, -1).replace(/[.,!?]+$/, '');
  return { url: found ? cleanLink(found) : null, rest: (found ? text.replace(found, ' ') : text).replace(/[ \t]+/g, ' ').trim() };
}

export const htmlToText = (html: string): string => decode(html
  .replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[\s\S]*?<\/\1\s*>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<(?:br|\/p|\/li|\/h\d|\/div|\/tr)\b[^>]*>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')).replace(/[ \t\r]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);

const isoMinutes = (x: unknown): string => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(String(x ?? ''));
  const n = m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
  return n ? String(n) : '';
};

/** Most recipe sites describe the recipe for search engines (schema.org), which gives exact ingredients and steps. */
export const draftFromPage = (html: string, source: string): Draft | null => draftsFromPage(html, source)[0] ?? null;

type Node = Record<string, unknown>;

/** What a page says about one recipe. Ingredients and steps are plain text by now, one per line. */
function draftOf(node: Node, title: string, ingredients: string[], all: string[], source: string, video?: Video, known: Ingredient[] = [], half = false): Draft | null {
  if (half ? !ingredients.length && !all.length : !ingredients.length || !all.length) return null;
  const steps = withoutPraise(all, htmlToText(String(node.description ?? '')));
  const area = list(node.recipeCuisine).map(String).join(' ').toLowerCase();
  return tidyDraft({
    ...emptyDraft, source, title: title.slice(0, 100), ingredients: ingredients.join('\n'), steps: steps.join('\n'),
    servings: /\d+/.exec(list(node.recipeYield).map(String).join(' '))?.[0] ?? '2', minutes: isoMinutes(node.totalTime) || isoMinutes(node.cookTime),
    cuisine: cuisines.find((c) => c !== 'Other' && area.includes(c.toLowerCase())) ?? 'Other',
    ...(video ? { video } : {}),
  }, known);
}

function draftFromNode(node: Node, source: string, known: Ingredient[] = [], half = false): Draft | null {
  const step = (s: unknown): string[] => {
    if (typeof s === 'string') return htmlToText(s).split('\n');
    const o = (s ?? {}) as Node;
    // "HowToSection": the steps of one part, such as the sauce.
    const part = o.itemListElement && is(o, 'HowToSection') && typeof o.name === 'string' ? sectionName(`${htmlToText(o.name).replace(/\s*:\s*$/, '')}:`) : null;
    return o.itemListElement ? [...(part ? [`${part}:`] : []), ...list(o.itemListElement).flatMap(step)] : [htmlToText(String(o.text ?? o.name ?? '')).replace(/\n/g, ' ')];
  };
  return draftOf(node, htmlToText(String(node.name ?? '')),
    list(node.recipeIngredient ?? node.ingredients).map((x) => htmlToText(String(x && typeof x === 'object' ? (x as Node).name ?? (x as Node).text ?? '' : x)).replace(/\n/g, ' ')).filter(Boolean),
    list(node.recipeInstructions).flatMap(step).filter(Boolean), source, list(node.video).map((v) => videoFromNode(v, source, node.recipeInstructions)).find((v) => v), known, half);
}

/** Slips that many sites make: a line break or a tab inside a text, and a comma after the last item. */
const mended = (json: string) => json.replace(/"(?:[^"\\]|\\[\s\S])*"|,(?=\s*[}\]])/g, (t) => (t === ',' ? '' : t.replace(/\r?\n/g, '\\n').replace(/[\u0000-\u001f]/g, ' ')));

/** What the scripts on a page say, for search engines. */
function scriptNodes(html: string): Node[] {
  const out: Node[] = [];
  for (const [, raw] of html.matchAll(/<script\b[^>]*application\/ld(?:\+|&#x2b;|&#43;|&plus;)json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    // Some sites wrap it in a comment.
    const text = /[[{][\s\S]*[\]}]/.exec(raw!.replace(/<!\[CDATA\[|\]\]>/g, ''))?.[0] ?? '';
    try { data = JSON.parse(text); } catch { try { data = JSON.parse(mended(text)); } catch { continue; } }
    const queue = list(data);
    for (let i = 0; i < queue.length && i < 500; i += 1) {
      const n = queue[i];
      if (!n || typeof n !== 'object') continue;
      const node = n as Node;
      queue.push(...list(node['@graph']), ...list(node.mainEntity), ...list(node.mainEntityOfPage), ...list(node.hasPart), ...list(node.itemListElement), ...list(node.item));
      out.push(node);
    }
  }
  // A recipe may only name its video, and describe it elsewhere on the page.
  const byId = new Map(out.filter((n) => typeof n['@id'] === 'string' && n['@type']).map((n) => [n['@id'], n]));
  return out.map((n) => (n.video ? { ...n, video: list(n.video).map((v) => { const ref = (v as Node | null)?.['@id']; return ref && !(v as Node)['@type'] ? byId.get(ref) ?? v : v; }) } : n));
}

const all = (e: El, prop: string): El[] => e.kids.flatMap((k) => (!isEl(k) ? [] : (k.attrs.itemprop ?? '').split(/\s+/).includes(prop) ? [k] : all(k, prop)));

/** Older sites mark the recipe in the page itself: itemprop="recipeIngredient". */
function markedDrafts(html: string, source: string, known: Ingredient[]): Draft[] {
  if (!/schema\.org\/Recipe\b/i.test(html)) return [];
  const out: Draft[] = [];
  const lines = (e: El) => linesOf(e, known);
  const plain = (e: El) => e.attrs.content !== undefined ? decode(e.attrs.content) : e.attrs.datetime ?? lines(e).join(' ');
  const read = (recipe: El) => {
    const found: Record<string, El[]> = {};
    const collect = (e: El, inside: string[]) => {
      for (const k of e.kids) {
        if (!isEl(k)) continue;
        const props = (k.attrs.itemprop ?? '').split(/\s+/).filter(Boolean);
        for (const p of props) if (!inside.includes(p)) (found[p] ??= []).push(k);
        // Something with its own name, such as the author, doesn't name the recipe.
        if (!('itemscope' in k.attrs)) collect(k, [...inside, ...props]);
      }
    };
    collect(recipe, []);
    // A list marked as a whole has a line for each item. An amount and a name side by side are one line.
    const ingredients = (found.recipeIngredient ?? found.ingredients ?? []).flatMap((e) => (e.attrs.content === undefined && hasLines(e) ? lines(e) : [plain(e)])).filter(Boolean);
    const steps = (found.recipeInstructions ?? []).flatMap((e) => {
      const texts = 'itemscope' in e.attrs ? all(e, 'text') : [];
      return (texts.length ? texts : [e]).flatMap((x) => (x.attrs.content !== undefined ? [plain(x)] : lines(x)));
    }).filter(Boolean);
    const first = (p: string) => found[p]?.[0] && plain(found[p][0]);
    const video = (found.video ?? []).map((e) => {
      const of = (p: string) => { const x = all(e, p)[0]; return x && (x.attrs.content ?? x.attrs.href ?? x.attrs.src ?? plain(x)); };
      return videoFromNode(Object.fromEntries(['name', 'duration', 'description', 'contentUrl', 'embedUrl', 'url'].map((p) => [p, of(p)])), source);
    }).find((v) => v);
    const draft = draftOf({ totalTime: first('totalTime'), cookTime: first('cookTime'), recipeYield: first('recipeYield'), recipeCuisine: first('recipeCuisine') }, first('name') ?? '', ingredients, steps, source, video, known);
    if (draft) out.push(draft);
  };
  const find = (e: El) => {
    for (const k of e.kids) if (isEl(k)) { if (/schema\.org\/Recipe\/?$/i.test((k.attrs.itemtype ?? '').trim())) read(k); else find(k); }
  };
  find(parseHtml(html));
  // Only the first line was marked, and the page shows more: then its text is the better source.
  const count = (t: string) => t.split('\n').length;
  const [only] = out;
  if (out.length === 1 && only && (count(only.ingredients) < 2 || count(only.steps) < 2)) {
    const { draft, hasIngredients, hasSteps } = scanText(cleanPage(html, known).text, known);
    if (hasIngredients && hasSteps && count(draft.ingredients) >= count(only.ingredients) && count(draft.steps) >= count(only.steps) && count(draft.ingredients + '\n' + draft.steps) > count(only.ingredients + '\n' + only.steps)) return [];
  }
  return out;
}
const hasLines = (e: El): boolean => e.kids.some((k) => isEl(k) && (/^(?:li|br|p|dt)$/.test(k.tag) || hasLines(k)));

/** "Recipe", and also "http://schema.org/Recipe". */
const is = (n: Node, type: string) => list(n['@type']).some((t) => typeof t === 'string' && t.replace(/^.*[/#:]/, '') === type);

/** The video of a page with one recipe on it: the only one it describes, or else the first player. */
export function pageVideo(html: string, source: string): Video | undefined {
  const described = scriptNodes(html).flatMap((n) => (is(n, 'VideoObject') ? [n] : list(n.video))).map((v) => videoFromNode(v, source)).filter((v) => v !== undefined);
  return new Set(described.map((v) => v.url)).size === 1 ? described[0] : playerIn(html, source);
}

/**
 * The data for search engines is one flat list, though the page may show "For the sauce" above some of it.
 * Finds the same lines on the page, and takes over the headings that stand between them.
 */
function withParts(draft: Draft, html: string, known: Ingredient[]): Draft {
  const key = (t: string) => t.toLowerCase().normalize('NFKC').replace(/[^\p{L}\d¼½¾⅓⅔⅛]/gu, '');
  const lines = draft.ingredients.split('\n');
  if (lines.length < 3 || lines.some((l) => l.endsWith(':'))) return draft;
  const rows = cleanPage(html, known).text.split('\n');
  const keys = rows.map(key);
  let from = 0;
  const at = lines.map((l) => { const i = keys.indexOf(key(l), from); if (i >= 0) from = i + 1; return i; });
  if (at.filter((i) => i >= 0).length < lines.length * 0.7) return draft;
  const heads = at.map((i, n) => {
    const r = rows[i - 1];
    if (i < 1 || r === undefined || (n > 0 && at[n - 1] === i - 1)) return null;
    const plain = r.length <= 40 && r.split(' ').length <= 5 && !/[\d.!?]/.test(r) && !AMOUNT_ONLY.test(r) && !INGREDIENTS.test(r) && !STEPS.test(r) && !/^(?:us customary|metric|imperial|cook mode|scale|print|servings?|units?)\b/i.test(r);
    const sure = COMPONENT.test(r) || /:$/.test(r);
    // Right between two ingredients, and not a food itself, it can only be a heading.
    return plain && (sure || (n > 0 && at[n - 1] === i - 2 && !matchIngredient(known, r)) || n === 0) ? { name: sectionName(`${r.replace(/\s*:$/, '')}:`), sure } : null;
  });
  if (!heads.slice(1).some((h) => h?.name)) return draft;
  return { ...draft, ingredients: lines.flatMap((l, n) => (heads[n]?.name ? [`${heads[n]!.name}:`, l] : [l])).join('\n') };
}

/** "Get the Creamy Tuscan Chicken recipe." */
const LEADS = /^(?:get|see|view|try|find|make|read|voir|d[ée]couvr\p{L}*|lire)\b.*\b(?:recipe|recette)|\b(?:recipe|recette)\b.*(?:here|ici)\b|^(?:full |get )?(?:the )?(?:recipe|recette)\s*[»>→.]*$/iu;
/**
 * "20 lazy dinners": a page that only names dishes, each with a link to its own recipe. Gives those names and links, so they can be opened one by one.
 * Empty for anything else: a heading and a link that belongs to it have to come together at least three times.
 */
export function roundup(html: string, source: string): { title: string; url: string }[] {
  const from = new URL(source);
  const key = (t: string) => t.toLowerCase().normalize('NFKC').replace(/\b(?:the|recipes?|recette|get)\b/g, '').replace(/[^\p{L}\d]/gu, '');
  const target = (href: string): string | null => {
    try { const u = new URL(decode(href), from); u.hash = ''; return /^https?:$/.test(u.protocol) && u.pathname.length > 1 && !(u.host === from.host && u.pathname === from.pathname) ? u.href : null; } catch { return null; }
  };
  const found = new Map<string, { title: string; url: string }>();
  const add = (title: string, url: string) => { const k = key(title); if (k.length > 2 && title.length <= 90 && ![...found.values()].some((x) => x.url === url) && !found.has(k)) found.set(k, { title, url }); };
  // What the page tells search engines, when it gives each dish its own address.
  for (const n of scriptNodes(html).filter((x) => is(x, 'ItemList'))) for (const x of list(n.itemListElement).map((i) => (i ?? {}) as Node)) {
    const item = (x.item && typeof x.item === 'object' ? x.item : {}) as Node;
    const url = target(String(x.url ?? item.url ?? item['@id'] ?? (typeof x.item === 'string' ? x.item : '')));
    const title = htmlToText(decode(String(x.name ?? item.name ?? ''))).replace(/\n/g, ' ');
    if (url && title && new URL(url).host === from.host) add(title, url);
  }
  if (found.size < 3) {
    found.clear();
    let title = '';
    const plain = (e: El) => linesOf(e).join(' ').trim();
    const walk = (e: El, around: string) => {
      for (const k of e.kids) {
        if (!isEl(k) || /^(?:script|style|nav|footer|svg|noscript)$/.test(k.tag)) continue;
        if (/^h[2-4]$/.test(k.tag)) {
          title = plain(k).replace(/^\d+\s*[.):-]?\s*/, '');
          const link = linkIn(k);
          const url = link && target(link.attrs.href ?? '');
          // A name that is itself the link, in a page that says how many there are: "15 soups".
          if (url && COUNT.test(pageTitle)) add(title, url);
          continue;
        }
        if (k.tag === 'a' && title) {
          const text = plain(k);
          const url = target(k.attrs.href ?? '');
          if (url && (LEADS.test(text) || LEADS.test(around) || (key(text).length > 4 && key(text) === key(title)))) { if (key(text).includes(key(title)) || LEADS.test(text) || LEADS.test(around)) add(title, url); }
          continue;
        }
        walk(k, /^(?:p|li|div|span|strong|em)$/.test(k.tag) && k.kids.length < 12 ? plain(k).slice(0, 160) : around);
      }
    };
    const page = parseHtml(html);
    const pageTitle = `${/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? ''} ${/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, ' ') ?? ''}`;
    walk(page, '');
  }
  return found.size < 3 ? [] : [...found.values()].slice(0, 40);
}
const COUNT = /\b\d{1,3}\+?\s+(?:[\p{L}’'&-]+\s+){0,5}(?:recipes|dinners|lunches|breakfasts|desserts|soups|salads|meals|ideas|dishes|recettes|id[ée]es|plats|dips|snacks|cookies|cakes|pastas)\b/iu;
const linkIn = (e: El): El | undefined => { for (const k of e.kids) if (isEl(k)) { if (k.tag === 'a') return k; const x = linkIn(k); if (x) return x; } return undefined; };

/** When a page tells search engines only half of it: the ingredients without the steps, or the other way around. */
export const halfFromPage = (html: string, source: string, known: Ingredient[] = []): Draft | null =>
  scriptNodes(html).filter((n) => is(n, 'Recipe')).map((n) => draftFromNode(n, source, known, true)).find((d) => d && (d.ingredients || d.steps)) ?? null;

/** Every recipe a page describes, such as a round-up of three sauces. */
export function draftsFromPage(html: string, source: string, known: Ingredient[] = []): Draft[] {
  const unique = (drafts: (Draft | null)[]): Draft[] => {
    const found = new Map<string, Draft>();
    for (const d of drafts) if (d && !found.has(d.title.toLowerCase()) && found.size < 20) found.set(d.title.toLowerCase(), d);
    return [...found.values()];
  };
  const exact = unique(scriptNodes(html).filter((n) => is(n, 'Recipe')).map((n) => draftFromNode(n, source, known)))
    .map((d, _, all) => (all.length === 1 ? withParts(d, html, known) : d));
  const drafts = exact.length ? exact : unique(markedDrafts(html, source, known));
  const video = drafts.length === 1 && !drafts[0]!.video ? pageVideo(html, source) : undefined;
  return video ? [{ ...drafts[0]!, video }] : drafts;
}

/**
 * What the platforms themselves offer other apps for a public link: a caption or title, and a cover picture.
 * Instagram's service may only be used to display a post, so the app asks for a screenshot there.
 */
export const embedAddress = (url: string, site: 'tiktok' | 'pinterest'): string =>
  `https://www.${site}.com/oembed${site === 'pinterest' ? '.json' : ''}?url=${encodeURIComponent(url.split('?')[0]!)}`;

/** Short links lead to the full one that the embed service needs. */
export const isShortLink = (url: string, site: Platform): boolean =>
  (site === 'tiktok' && !/tiktok\.com\/@/i.test(url)) || (site === 'pinterest' && !/\/pin\//i.test(url));

export interface Embed { caption: string; image: string | null }
export function readEmbed(body: string): Embed {
  try {
    const { title, thumbnail_url: image } = JSON.parse(body) as { title?: unknown; thumbnail_url?: unknown };
    return { caption: typeof title === 'string' ? decode(title).trim() : '', image: typeof image === 'string' && /^https:\/\//.test(image) ? image : null };
  } catch { return { caption: '', image: null }; }
}
