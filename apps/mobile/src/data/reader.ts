import { Platform } from 'react-native';
import { cleanLink, draftFromText, platformNames, platformOf, readAnswer, readingPrompt, type Draft, type Ingredient, type Reading } from '@musskuba/core';
import { use, type Sample } from './claude';
import { ReadError } from './errors';
import { stillsOf, type Media } from './pictures';
import { API, call, deviceToken } from './sync';

export type Source = { kind: 'text'; text: string } | { kind: 'media'; media: Media[] } | { kind: 'link'; url: string; caption: string };
export interface ReadDone { draft: Draft; note?: string }

/** Photos, videos and links need Claude: through your server on phones, or directly on the published web page. */
export const canRead = Platform.OS === 'web' || !!API;

const messages: Record<string, string> = {
  not_granted: 'Muss Kuba needs your OK to use Claude for reading recipes. You can still type the recipe in.',
  sampling_disabled: 'Claude isn’t available on this account. You can still type the recipe in.',
  rate_limited: 'You’ve reached a Claude usage limit. Try again later, or type the recipe in.',
  session_expired: 'You’ve been signed out. Sign in to Claude again, then retry.',
  image_rejected: 'One of the pictures couldn’t be read. Use JPEG, PNG or WebP under 20 MB.',
  images_unavailable: 'Pictures can’t be read here. Copy the recipe’s text and paste it instead.',
  prompt_too_large: 'That’s too much text. Paste only the recipe.',
  refused: 'Claude couldn’t read that one. Try pasting just the ingredients and steps.',
};
const broken = 'Something went wrong while reading it. Try again, or type the recipe in.';

const noLink = (url: string) => {
  const p = platformOf(url);
  return new ReadError(p === 'web'
    ? 'The full recipe didn’t turn up for that link. Open the page, copy the recipe and paste it as text, or use a screenshot.'
    : `${platformNames[p]} didn’t give us a full recipe for that link. Paste its caption in the caption box, or add screenshots or a saved copy of the video.`, true);
};

async function throughServer(source: Source, signal: AbortSignal): Promise<ReadDone> {
  const token = await deviceToken().catch(() => undefined);
  if (!token) throw new ReadError('Can’t reach Muss Kuba’s server. Check your connection, or type the recipe in.');
  let res: Response;
  try {
    if (source.kind === 'media') {
      const form = new FormData();
      // React Native reads the file from its address. Browsers need the file itself.
      for (const m of source.media) form.append('file', (m.blob ?? { uri: m.uri, name: m.name, type: m.type }) as Blob);
      res = await call('/v1/import/media', { method: 'POST', body: form, signal }, token, 180_000);
    } else {
      const body = source.kind === 'text' ? { text: source.text } : { url: source.url, ...(source.caption ? { text: source.caption } : {}) };
      res = await call('/v1/import', { method: 'POST', body: JSON.stringify(body), signal }, token, 130_000);
    }
  } catch { throw new ReadError(signal.aborted ? '' : 'The connection dropped while reading it. Try again.'); }
  const data = (await res.json().catch(() => ({}))) as { draft?: Draft; note?: string; error?: string; message?: string };
  if (res.ok && data.draft) return { draft: data.draft, ...(data.note ? { note: data.note } : {}) };
  // Our own errors have short lowercase codes and messages meant to be shown.
  throw new ReadError(data.message && /^[a-z_]+$/.test(data.error ?? '') ? data.message : broken, data.error === 'need_more');
}

async function throughPage(sample: Sample, source: Source, catalog: Ingredient[], signal: AbortSignal): Promise<ReadDone> {
  const limits = await sample.limits().catch(() => ({} as Awaited<ReturnType<Sample['limits']>>));
  let reading: Reading;
  const options: { images?: Blob[]; webSearch?: boolean } = {};
  if (source.kind === 'text') reading = { kind: 'text', text: source.text };
  else if (source.kind === 'link' && source.caption) reading = { kind: 'caption', text: source.caption, platform: platformOf(source.url) };
  else if (source.kind === 'link') {
    if (!limits.webSearch) throw noLink(source.url);
    options.webSearch = true;
    reading = { kind: 'search', url: source.url };
  } else {
    if (!limits.images) throw new ReadError(messages.images_unavailable!);
    const max = limits.images.maxCount;
    const video = source.media.find((m) => m.video);
    if (video) { options.images = await stillsOf(video, Math.min(max, 14)); reading = { kind: 'frames' }; }
    else {
      if (source.media.length > max) throw new ReadError(`Choose up to ${max} pictures at a time.`);
      options.images = source.media.flatMap((m) => m.blob ?? []);
      reading = { kind: 'pictures' };
    }
  }

  let answer: unknown;
  try { answer = await sample.json(readingPrompt(reading, catalog), { ...options, signal, cache: false }); }
  catch (e) {
    const code = (e as { code?: string })?.code ?? '';
    throw new ReadError(code === 'cancelled' || signal.aborted ? '' : messages[code] ?? broken);
  }
  const result = readAnswer(answer, catalog, source.kind === 'link' ? source.url : '');
  if (!result.ok) {
    if (source.kind === 'link') throw noLink(source.url);
    throw new ReadError(`No complete recipe found. ${result.reason || 'Make sure the ingredients and steps are both included.'}`);
  }
  const note = [reading.kind === 'search' ? 'Found through web search, not by opening the page. Compare it with the original before cooking.' : '', result.note].filter(Boolean).join(' ');
  return { draft: result.draft, ...(note ? { note } : {}) };
}

export async function readRecipe(source: Source, catalog: Ingredient[], signal: AbortSignal): Promise<ReadDone> {
  if (source.kind === 'link') {
    const url = cleanLink(source.url);
    if (!url) throw new ReadError('That doesn’t look like a web link.');
    source = { ...source, url };
  }
  const sample = Platform.OS === 'web' ? await use('sample') : null;
  if (signal.aborted) throw new ReadError('');
  if (sample) return throughPage(sample, source, catalog, signal);
  if (API) return throughServer(source, signal);
  if (source.kind === 'text') return { draft: draftFromText(source.text), note: 'Sorted without Claude, so check that each line landed in the right box.' };
  throw new ReadError('Reading photos and links needs Claude, which isn’t available here. Paste the recipe’s text instead.');
}
