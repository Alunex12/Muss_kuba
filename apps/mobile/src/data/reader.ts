import { Platform } from 'react-native';
import {
  captionFromEmbed, cleanLink, draftFromPage, embedAddress, htmlToText, platformNames, platformOf, scanText, type Draft, type Ingredient, type Platform as Site,
} from '@musskuba/core';
import { ReadError } from './errors';
import type { Media } from './pictures';
import { textIn, type Progress } from './text';

export type Source = { kind: 'text'; text: string } | { kind: 'media'; media: Media[]; link: string } | { kind: 'link'; url: string; caption: string };
export interface ReadDone { draft: Draft; note?: string }

/** Everything is read on this device, with rules instead of an AI service. */
function sort(text: string, known: Ingredient[], source: string, nothing: () => ReadError): ReadDone {
  const { draft, hasIngredients, hasSteps } = scanText(text, known);
  if (!hasIngredients && !hasSteps) throw nothing();
  const note = !hasSteps ? 'The ingredients are in, but no steps were found. Add them below.'
    : !hasIngredients ? 'The steps are in, but no ingredients were found. Add them below.'
      : 'Check that every line landed in the right box, and that the amounts are right.';
  return { draft: { ...draft, source }, note };
}

async function get(url: string, signal: AbortSignal): Promise<{ url: string; body: string }> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  const cancel = () => stop.abort();
  signal.addEventListener('abort', cancel);
  try {
    const res = await fetch(url, { signal: stop.signal, headers: { accept: 'text/html,application/json;q=0.9', 'accept-language': 'en,fr;q=0.8' } });
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > 6_000_000) throw new Error(String(res.status));
    return { url: res.url || url, body: await res.text() };
  } finally { clearTimeout(timer); signal.removeEventListener('abort', cancel); }
}

const askForMore = (site: Site) => new ReadError(site === 'web'
  ? 'The full recipe wasn’t found on that page. Copy it and paste it as text, or use a screenshot.'
  : `${platformNames[site]} didn’t give us a full recipe for that link. Paste its caption in the caption box, or add screenshots or a saved copy of the video.`, true);

async function readLink(raw: string, caption: string, known: Ingredient[], signal: AbortSignal): Promise<ReadDone> {
  const url = cleanLink(raw);
  if (!url) throw new ReadError('That doesn’t look like a web link.');
  const site = platformOf(url);
  const nothing = () => askForMore(site);
  if (caption) return sort(caption, known, url, nothing);
  if (site === 'instagram') throw new ReadError('Instagram doesn’t share captions with other apps. Add a screenshot of the caption, or paste it.', true);
  if (Platform.OS === 'web') throw new ReadError(`Links open in the phone app, but this preview isn’t allowed to visit other sites. ${site === 'web' ? 'Paste the recipe as text' : 'Paste the caption above'}, or use a screenshot.`, true);

  let page: { url: string; body: string };
  try {
    // The share button gives short TikTok links, which lead to the full one.
    const full = site === 'tiktok' && !/tiktok\.com\/@/i.test(url) ? (await get(url, signal)).url : url;
    page = await get(site === 'tiktok' ? embedAddress(full) : url, signal);
  } catch (e) {
    if (signal.aborted) throw new ReadError('');
    throw site === 'web' ? new ReadError('That page couldn’t be opened. Check the link and your connection, or paste the recipe as text.', true) : nothing();
  }
  if (site !== 'web') return sort(captionFromEmbed(page.body), known, url, nothing);
  const exact = draftFromPage(page.body, url);
  if (exact) return { draft: exact };
  const text = htmlToText(page.body);
  const loose = scanText(text, known);
  // A whole page holds a lot that isn't the recipe, so both halves have to be there.
  if (!loose.hasIngredients || !loose.hasSteps) throw nothing();
  return sort(text, known, url, nothing);
}

export async function readRecipe(source: Source, known: Ingredient[], signal: AbortSignal, progress: Progress): Promise<ReadDone> {
  if (source.kind === 'link') return readLink(source.url, source.caption, known, signal);
  if (source.kind === 'text') return sort(source.text, known, '', () => new ReadError('No recipe was found in that text. Include the ingredients and the steps.'));
  const text = await textIn(source.media, signal, progress);
  if (signal.aborted) throw new ReadError('');
  const video = source.media.some((m) => m.video);
  return sort(text, known, source.link, () => new ReadError(text.trim()
    ? `There’s text in that ${video ? 'video' : 'picture'}, but it doesn’t look like a recipe. Get closer, or crop to the ingredients and steps.`
    : video ? 'No text was found in that video. Muss Kuba reads the words on screen, not the sound. Paste its caption instead.'
      : 'No text was found in that picture. Muss Kuba reads written recipes, but can’t recognize a dish from a photo of the food.'));
}
