import { emptyDraft, type Draft } from './import.ts';
import type { Cuisine, Meal } from './types.ts';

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

/** Apps share text such as "Look at this! https://vm.tiktok.com/abc/". Finds the link and keeps the rest. */
export function splitShared(text: string): { url: string | null; rest: string } {
  const found = /https?:\/\/[^\s<>"']+/i.exec(text)?.[0].replace(/[).,!?]+$/, '');
  return { url: found ? cleanLink(found) : null, rest: (found ? text.replace(found, ' ') : text).replace(/[ \t]+/g, ' ').trim() };
}

const entities: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°',
  eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', ucirc: 'û', ugrave: 'ù', oelig: 'œ', rsquo: '’', lsquo: '‘', hellip: '…', ndash: '–', mdash: '—',
};
const decode = (t: string) => t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
  if (e[0] !== '#') return entities[e] ?? entities[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});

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

/** Every recipe a page describes, such as a round-up of three sauces. */
export function draftsFromPage(html: string, source: string): Draft[] {
  const found = new Map<string, Draft>();
  for (const [, raw] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(raw!); } catch { continue; }
    const queue = list(data);
    for (let i = 0; i < queue.length && i < 500; i += 1) {
      const n = queue[i];
      if (!n || typeof n !== 'object') continue;
      const node = n as Record<string, unknown>;
      queue.push(...list(node['@graph']), ...list(node.mainEntity));
      if (!list(node['@type']).includes('Recipe')) continue;
      const step = (s: unknown): string[] => {
        if (typeof s === 'string') return htmlToText(s).split('\n');
        const o = (s ?? {}) as Record<string, unknown>;
        return o.itemListElement ? list(o.itemListElement).flatMap(step) : [htmlToText(String(o.text ?? o.name ?? '')).replace(/\n/g, ' ')];
      };
      const ingredients = list(node.recipeIngredient ?? node.ingredients).map((x) => htmlToText(String(x)).replace(/\n/g, ' ')).filter(Boolean);
      const steps = list(node.recipeInstructions).flatMap(step).filter(Boolean);
      if (!ingredients.length || !steps.length) continue;
      const area = list(node.recipeCuisine).map(String).join(' ').toLowerCase();
      const draft: Draft = {
        ...emptyDraft, source, title: htmlToText(String(node.name ?? '')).slice(0, 100), ingredients: ingredients.join('\n'), steps: steps.join('\n'),
        servings: /\d+/.exec(list(node.recipeYield).map(String).join(' '))?.[0] ?? '2', minutes: isoMinutes(node.totalTime) || isoMinutes(node.cookTime),
        cuisine: cuisines.find((c) => c !== 'Other' && area.includes(c.toLowerCase())) ?? 'Other',
      };
      const name = draft.title.toLowerCase();
      if (!found.has(name) && found.size < 20) found.set(name, draft);
    }
  }
  return [...found.values()];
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
