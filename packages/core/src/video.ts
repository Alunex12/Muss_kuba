import { headingOf, isExtra, isExtraTitle, stepLike } from './clean.ts';
import { decode, isEl, parseHtml, type El } from './html.ts';
import type { Moment, Video } from './types.ts';

/** The cooking video of a recipe page: where it is and what the site says about it. The video itself is never copied. */

type Node = Record<string, unknown>;
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);
const object = (x: unknown): Node => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Node) : {});
const line = (x: unknown, most = 100): string => (typeof x === 'string' ? decode(x).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');

const hostOf = (u: URL) => u.hostname.toLowerCase().replace(/^(?:www|m|player)\./, '');
const ID = /^[\w-]{11}$/;
/** A file plays in the app. Everything else opens where it lives. */
const FILE = /\.(?:mp4|m4v|mov|webm|m3u8)$/i;

/** An address people can open, or null. The same video has one address, however the page wrote it. */
export function videoAddress(raw: unknown, page: string): { url: string; file?: boolean } | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let u: URL;
  try { u = new URL(decode(raw.trim()), page || undefined); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  u.protocol = 'https:';
  const host = hostOf(u);
  const path = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? path[0] : u.searchParams.get('v') ?? (/^(?:embed|shorts|live|v)$/.test(path[0] ?? '') ? path[1] : undefined);
    return id && ID.test(id) && id !== 'videoseries' ? { url: `https://www.youtube.com/watch?v=${id}` } : null;
  }
  if (host === 'vimeo.com') {
    const at = path.findIndex((p) => /^\d+$/.test(p));
    if (at < 0) return null;
    const key = u.searchParams.get('h') ?? path[at + 1];
    return { url: `https://vimeo.com/${path[at]}${key && /^[\da-f]+$/i.test(key) ? `/${key}` : ''}` };
  }
  if (host === 'dailymotion.com' || host === 'geo.dailymotion.com') {
    const id = path[path.indexOf('video') + 1] ?? u.searchParams.get('video');
    return path.includes('video') && id && /^\w+$/.test(id) ? { url: `https://www.dailymotion.com/video/${id}` } : null;
  }
  return FILE.test(u.pathname) ? { url: u.href, file: true } : { url: u.href };
}

const SITES: Record<string, [name: string, at: (url: string, s: number) => string]> = {
  'youtube.com': ['YouTube', (u, s) => `${u}&t=${s}s`], 'vimeo.com': ['Vimeo', (u, s) => `${u}#t=${s}s`], 'dailymotion.com': ['Dailymotion', (u, s) => `${u}?start=${s}`],
};
const known = (v: Video) => SITES[hostOf(new URL(v.url))];
/** "YouTube", or the address of the site. */
export const videoSite = (v: Video): string => known(v)?.[0] ?? hostOf(new URL(v.url));
/** The address that starts at a moment, where the site has one. */
export const videoAt = (v: Video, at: number): string | null => known(v)?.[1](v.url, Math.floor(at)) ?? null;
/** 245 is "4:05". */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  const two = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** "PT4M5S", 95 or "95". */
function secondsIn(x: unknown): number | undefined {
  const t = String(x ?? '').trim();
  const m = /^P(?:\d+D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)(?:\.\d+)?S)?$/i.exec(t);
  const n = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : t ? Number(t) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
}

/** Lines that start with a time: "1:05 - Chop the onion". */
function timed(text: unknown): Moment[] {
  if (typeof text !== 'string') return [];
  const found = decode(text).replace(/<br\b[^>]*>/gi, '\n').split('\n').flatMap((l) => {
    const m = /^[^\p{L}\d]*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?!\d)[^\p{L}\d]*([\p{L}\d].*)$/u.exec(l.trim());
    return m ? [{ at: Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]), name: line(m[4]) }] : [];
  });
  // One time in a text can mean anything. Several that go up are chapters.
  return found.length > 1 && found.every((f, i) => !i || f.at >= found[i - 1]!.at) ? found : [];
}

const MOST = 12;
/** A transcript has a line every few seconds. Only what tells you to do something is a key moment. */
function keyLines(all: Moment[]): Moment[] {
  const steps = all.filter((m) => stepLike(m.name));
  return steps.length <= MOST ? steps : Array.from({ length: MOST }, (_, i) => steps[Math.round((i * (steps.length - 1)) / (MOST - 1))]!);
}

function inOrder(moments: Moment[], seconds?: number): Moment[] {
  const at = new Map<number, Moment>();
  for (const m of moments) if (m.name && !at.has(m.at) && (!seconds || m.at < seconds)) at.set(m.at, m);
  return [...at.values()].sort((a, b) => a.at - b.at).slice(0, 30);
}
const clips = (x: unknown, name = ''): Moment[] => list(x).map(object).flatMap((c) => { const at = secondsIn(c.startOffset); return at === undefined ? [] : [{ at, name: line(c.name) || name }]; });

/** From what the page says about the video. The steps of the recipe may point into it. */
export function videoFromNode(x: unknown, page: string, steps: unknown = []): Video | undefined {
  const v = typeof x === 'string' ? { url: x } as Node : object(x);
  const found = [v.contentUrl, v.embedUrl, v.url].flatMap(list).map((u) => videoAddress(u, page)).filter((a) => a !== null);
  // "url" is often only the page that the video stands on.
  const address = found.find((a) => a.file || known({ ...a, title: '' })) ?? [v.embedUrl, v.contentUrl].flatMap(list).map((u) => videoAddress(u, page)).find((a) => a !== null);
  if (!address) return undefined;
  const seconds = secondsIn(v.duration) || undefined;
  const all = (s: unknown): Node[] => list(s).map(object).flatMap((o) => [o, ...all(o.itemListElement)]);
  const sources = [() => clips(v.hasPart), () => all(steps).flatMap((s) => clips(s.video, line(s.name) || line(s.text))), () => timed(v.description), () => keyLines(timed(v.transcript))];
  let moments: Moment[] = [];
  for (const from of sources) if (!moments.length) moments = inOrder(from(), seconds);
  return { ...address, title: line(v.name), ...(seconds ? { seconds } : {}), ...(moments.length ? { moments } : {}) };
}

/** What players are called when nobody gave them a name. */
const NO_NAME = /^(?:(?:youtube|vimeo|dailymotion)?\s*(?:embedded\s+)?video(?:\s+player)?|embed(?:ded)?.*|iframe)$/i;

/** Pages that load a player late keep its address in data-src, data-lazy-src, data-cmp-src and so on. */
const sources = (e: El): string[] => Object.keys(e.attrs).filter((n) => n === 'src' || /^data-(?:[\w-]+-)?src$/.test(n)).map((n) => e.attrs[n]!);

/** The first video player in the page itself, outside ads, comments and suggestions. */
export function playerIn(html: string, page: string): Video | undefined {
  const named = (e: El) => { const t = line(e.attrs.title ?? e.attrs.playlabel); return NO_NAME.test(t) ? '' : t; };
  const player = (e: El): Video | undefined => {
    const id = e.tag === 'lite-youtube' ? e.attrs.videoid : e.attrs['data-ytid'] ?? e.attrs['data-youtube-id'];
    if (id && ID.test(id)) return { url: `https://www.youtube.com/watch?v=${id}`, title: named(e) };
    const places = sources(e);
    if (e.tag === 'iframe') { const a = places.filter((p) => !/[?&;]background=1\b/.test(p)).map((p) => videoAddress(p, page)).find((x) => x && known({ ...x, title: '' })); return a ? { ...a, title: named(e) } : undefined; }
    // One that starts by itself is decoration or an ad.
    if (e.tag !== 'video' || 'autoplay' in e.attrs) return undefined;
    for (const k of e.kids) if (isEl(k) && k.tag === 'source') places.push(...sources(k));
    const a = places.map((p) => videoAddress(p, page)).find((x) => x?.file);
    return a ? { ...a, title: named(e) } : undefined;
  };
  const find = (e: El): Video | undefined => {
    let skip = false;
    for (const k of e.kids) {
      if (!isEl(k)) continue;
      if (headingOf(k)) skip = isExtraTitle(k);
      if (skip || isExtra(k)) continue;
      const found = player(k) ?? find(k);
      if (found) return found;
    }
    return undefined;
  };
  return find(parseHtml(html));
}

/** Makes a saved video usable again, or drops it. */
export function tidyVideo(x: unknown): Video | undefined {
  const v = object(x);
  const address = videoAddress(v.url, '');
  if (!address) return undefined;
  const seconds = typeof v.seconds === 'number' && v.seconds > 0 ? v.seconds : undefined;
  const moments = list(v.moments).map(object).flatMap((m) => (typeof m.at === 'number' && m.at >= 0 && typeof m.name === 'string' && m.name ? [{ at: m.at, name: m.name }] : []));
  return { ...address, title: typeof v.title === 'string' ? v.title : '', ...(seconds ? { seconds } : {}), ...(moments.length ? { moments } : {}) };
}
