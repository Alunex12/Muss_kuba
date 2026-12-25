import { cleanLink, platformNames, platformOf, type Platform, type Reading } from '@musskuba/core';
import { ImportError } from './errors.ts';
import type { Fetcher } from './fetch.ts';

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°' };
const decode = (t: string) => t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
  if (e[0] !== '#') return entities[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});

export const htmlToText = (html: string): string => decode(html
  .replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[\s\S]*?<\/\1\s*>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<(?:br|\/p|\/li|\/h\d|\/div|\/tr)\b[^>]*>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')).replace(/[ \t\r]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);

/** Most recipe sites describe the recipe for search engines (schema.org). That is cleaner than the page itself. */
export function recipeData(html: string): string | null {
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
        if (typeof s === 'string') return [htmlToText(s)];
        const o = (s ?? {}) as Record<string, unknown>;
        return o.itemListElement ? list(o.itemListElement).flatMap(step) : [htmlToText(String(o.text ?? o.name ?? ''))];
      };
      const ingredients = list(node.recipeIngredient ?? node.ingredients).map((x) => htmlToText(String(x))).filter(Boolean);
      const steps = list(node.recipeInstructions).flatMap(step).filter(Boolean);
      if (!ingredients.length || !steps.length) continue;
      return [
        htmlToText(String(node.name ?? '')), node.recipeYield && `Serves: ${list(node.recipeYield).join(', ')}`,
        node.totalTime && `Total time (ISO 8601): ${String(node.totalTime)}`, 'Ingredients:', ...ingredients, 'Steps:', ...steps,
      ].filter(Boolean).join('\n');
    }
  }
  return null;
}

const json = (body: string): Record<string, unknown> => { try { return JSON.parse(body) as Record<string, unknown>; } catch { return {}; } };

/** The caption, from each platform's own embed service. Neither gives us the video itself. */
async function captionOf(url: string, platform: Platform, get: Fetcher, metaToken?: string): Promise<string> {
  if (platform === 'tiktok') {
    // Links from the share button are short ones that redirect to the video.
    const full = /^https?:\/\/(www\.|m\.)?tiktok\.com\/@/i.test(url) ? url : (await get(url)).url;
    if (platformOf(full) !== 'tiktok') return '';
    const page = await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(full.split('?')[0]!)}`);
    const title = page.status === 200 ? json(page.body).title : '';
    return typeof title === 'string' ? decode(title).trim() : '';
  }
  const post = /instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i.exec(url);
  if (!post) return '';
  const clean = `https://www.instagram.com/${post[1]!.toLowerCase().replace('reels', 'reel')}/${post[2]}/`;
  const page = await get(`https://graph.facebook.com/v27.0/instagram_oembed?omitscript=true&url=${encodeURIComponent(clean)}${metaToken ? `&access_token=${encodeURIComponent(metaToken)}` : ''}`);
  const html = page.status === 200 ? json(page.body).html : '';
  // Meta doesn't promise a caption here. When there is one, it sits between these two fixed lines.
  return typeof html === 'string'
    ? htmlToText(html).replace(/View this (?:post|reel|photo|video) on Instagram/gi, '').replace(/A (?:post|reel|photo|video) shared by [^\n]*/gi, '').trim()
    : '';
}

export const askForMore = (platform: Platform) => new ImportError('need_more', platform === 'web'
  ? 'No full recipe was found on that page. Paste the recipe’s text, or add a screenshot.'
  : `${platformNames[platform]} didn’t give us a full recipe for that link. Paste its caption in the caption box, or add screenshots or a saved copy of the video.`);

export async function readLink(raw: string, caption: string, get: Fetcher, metaToken?: string): Promise<{ url: string; platform: Platform; reading: Reading }> {
  const url = cleanLink(raw);
  if (!url) throw new ImportError('bad_input', 'That doesn’t look like a web link.');
  const platform = platformOf(url);
  if (caption) return { url, platform, reading: { kind: 'caption', text: caption, platform } };
  if (platform !== 'web') {
    const text = await captionOf(url, platform, get, metaToken);
    if (text.length < 40) throw askForMore(platform);
    return { url, platform, reading: { kind: 'caption', text, platform } };
  }
  const page = await get(url);
  if (page.status !== 200 || !/html/i.test(page.type)) throw askForMore('web');
  const data = recipeData(page.body);
  const text = data ?? htmlToText(page.body);
  if (!data && text.length < 150) throw askForMore('web');
  return { url, platform, reading: { kind: 'page', text } };
}
