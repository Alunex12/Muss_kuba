import { Platform } from 'react-native';
import {
  cleanLink, cleanPage, halfFromPage, roundup, tidyLine, splitShared, draftsFromPage, embedAddress, htmlToText, isShortLink, joinPages, oddLines, pageVideo, readEmbed, repairText, platformNames, platformOf, scanRecipes, scanText, type Draft, type HowMany, type Ingredient, type Platform as Site, type Video,
} from '@musskuba/core';
import { ReadError } from './errors';
import { shrink, type Media } from './pictures';
import { textIn, type Progress } from './text';

export type Source = { kind: 'text'; text: string; link?: string; /** Of the page the text came from, when it is sorted again. */ video?: Video } | { kind: 'media'; media: Media[]; link: string } | { kind: 'link'; url: string; caption: string } | { kind: 'links'; links: Listed[] };
/** A dish on a page that only names dishes, with the address of its own recipe. */
export interface Listed { title: string; url: string }
/** One recipe, or several when the source holds more than one. */
export interface Found { draft: Draft; guessed?: boolean }
export interface ReadDone { found: Found[]; note?: string; /** Lines whose amount was misread and worked out, to look at twice. */ unsure?: string[]; /** Lines that may not belong to the recipe, such as a comment on the page. */ odd?: string[]; /** Everything as a single recipe, for when it was split by mistake. */ whole?: Draft; /** The words that were read, to sort again without another reading. */ text?: string; /** The video on the page that was read as text. */ video?: Video; /** The page only names dishes: these, each with its own page. Nothing is found until some are picked. */ list?: Listed[]; /** Picked from such a list, but couldn't be read. */ missed?: Listed[] }

/** One recipe has the page's video. With several, nobody knows whose it is, unless they turn out to be one. */
function withVideo(done: ReadDone, video: Video | undefined): ReadDone {
  if (!video) return done;
  return { ...done, video, found: done.found.length === 1 ? done.found.map((f) => ({ ...f, draft: { ...f.draft, video } })) : done.found, ...(done.whole ? { whole: { ...done.whole, video } } : {}) };
}

/** Everything is read on this device, with rules instead of an AI service. */
function sort(text: string, known: Ingredient[], source: string, nothing: () => ReadError, how: HowMany, pages: string[] = []): ReadDone {
  let all = scanRecipes(text, known, how);
  // Told that there are several, and no names tell them apart: then each picture is one.
  if (how === 'several' && all.length < 2 && pages.length > 1) all = pages.flatMap((p) => scanRecipes(p, known, 'one')).filter((x) => x.hasIngredients || x.hasSteps);
  if (how === 'several' && all.length < 2 && (all[0]?.hasIngredients || all[0]?.hasSteps)) return { found: [{ draft: { ...all[0]!.draft, source } }], text, note: 'Only one recipe could be told apart. To split it yourself, open Text, leave an empty line above each recipe’s name, choose “Several” and read it again.' };
  if (all.length > 1) return { text, found: all.map(({ draft, guessed }) => ({ draft: { ...draft, source }, ...(guessed ? { guessed } : {}) })), whole: { ...scanText(text, known).draft, source } };
  const { draft, hasIngredients, hasSteps, guessed } = all[0]!;
  if (!hasIngredients && !hasSteps) throw nothing();
  const note = !hasSteps ? 'The ingredients are in, but no steps were found. Add them below.'
    : !hasIngredients ? 'The steps are in, but no ingredients were found. Add them below.'
      : guessed ? 'No steps were written, so we added “Mix everything together”. Change it if there’s more to it.'
      : 'Check that every line landed in the right box, and that the amounts are right.';
  return { text, found: [{ draft: { ...draft, source } }], note };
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
  : `${platformNames[site]} didn’t include a recipe with that link. ${site === 'pinterest' ? 'If the pin leads to a recipe website, paste that link instead, or add a screenshot of the pin.' : 'Add screenshots or a saved copy of the video, or paste its caption.'}`, true);

async function readLink(raw: string, caption: string, known: Ingredient[], signal: AbortSignal, progress: Progress, how: HowMany): Promise<ReadDone> {
  const url = cleanLink(raw);
  if (!url) throw new ReadError('That doesn’t look like a web link.');
  const site = platformOf(url);
  const nothing = () => askForMore(site);
  /** "Full recipe at www.site.com/pancakes" in a caption: the recipe is there. One step further, and no more. */
  const follow = async (words: string): Promise<ReadDone | null> => {
    const next = site === 'web' || Platform.OS === 'web' ? null : splitShared(words).url;
    if (!next || next === url || platformOf(next) !== 'web') return null;
    return readLink(next, '', known, signal, progress, how).catch(() => { if (signal.aborted) throw new ReadError(''); return null; });
  };
  if (caption) {
    const loose = scanText(caption, known);
    return (!(loose.hasIngredients && loose.hasSteps) && await follow(caption)) || sort(caption, known, url, nothing, how);
  }
  if (site === 'instagram') throw new ReadError('Instagram doesn’t share captions with other apps. Add a screenshot of the caption, or paste it.', true);
  if (Platform.OS === 'web') throw new ReadError(`Links open in the phone app, but this preview isn’t allowed to visit other sites. ${site === 'web' ? 'Paste the recipe as text' : 'Paste the caption above'}, or use a screenshot.`, true);

  let page: { url: string; body: string };
  try {
    if (site !== 'web') {
      const full = isShortLink(url, site) ? (await get(url, signal)).url : url;
      const { caption: line, image } = readEmbed((await get(embedAddress(full, site), signal)).body);
      // Captions often run on in one line. A sentence is a row of its own.
      const words = line.replace(/(?<=[.!?])\s+(?=\p{Lu})/gu, '\n');
      const first = scanText(words, known);
      if ((first.hasIngredients && first.hasSteps) || scanRecipes(words, known).length > 1) return sort(words, known, url, nothing, how);
      const elsewhere = await follow(line);
      if (elsewhere) return elsewhere;
      // The caption isn't the whole recipe. The cover picture often has the rest written on it.
      progress(1, 2);
      const cover = image ? await shrink(image).then((m) => textIn([m], signal, () => {})).then((t) => repairText(t.join('\n')).text, () => '') : '';
      if (signal.aborted) throw new ReadError('');
      const extra = scanText(cover, known);
      return sort(extra.hasIngredients || extra.hasSteps ? `${cover}\n${words}` : words, known, url, nothing, how);
    }
    page = await get(url, signal);
  } catch (e) {
    if (signal.aborted) throw new ReadError('');
    if (e instanceof ReadError) throw e;
    if (site !== 'web' && e instanceof TypeError) throw new ReadError(`${platformNames[site]} couldn’t be reached. Check your connection and try again.`, true);
    throw site === 'web' ? new ReadError('That page couldn’t be opened. Check the link and your connection, or paste the recipe as text.', true) : nothing();
  }
  const exact = draftsFromPage(page.body, url, known);
  if (exact.length) return { found: exact.map((draft) => ({ draft })), odd: oddLines(exact) };
  // "20 lazy dinners": names and links, and not one ingredient.
  const listed = roundup(page.body, page.url);
  if (listed.length) return { found: [], list: listed };
  // A whole page holds a lot that isn't the recipe, so both halves have to be there.
  const complete = (t: string) => { const loose = scanText(t, known); return loose.hasIngredients && loose.hasSteps; };
  // If too much was cleaned away, the page is read as it is.
  const clean = cleanPage(page.body, known);
  const text = complete(clean.text) ? clean.text : htmlToText(page.body);
  if (!complete(text)) {
    const half = halfFromPage(page.body, url, known);
    if (!half) throw nothing();
    return { found: [{ draft: half }], odd: oddLines([half]), note: half.steps ? 'The steps are in, but no ingredients were found. Add them below.' : 'The ingredients are in, but no steps were found. Add them below.' };
  }
  const done = withVideo(sort(text, known, url, nothing, how), pageVideo(page.body, url));
  return { ...done, odd: oddLines([...done.found.map((f) => f.draft), ...(done.whole ? [done.whole] : [])], clean.doubt) };
}

/** Opens the picked dishes of a list, three at a time so a slow site or phone keeps up. One that fails doesn't stop the rest. */
async function readLinks(links: Listed[], known: Ingredient[], signal: AbortSignal, progress: Progress): Promise<ReadDone> {
  const done: (ReadDone | null)[] = links.map(() => null);
  let next = 0;
  let ready = 0;
  progress(0, links.length);
  const worker = async () => {
    while (next < links.length && !signal.aborted) {
      const i = next++;
      done[i] = await readLink(links[i]!.url, '', known, signal, () => {}, 'auto').catch(() => null);
      progress(ready += 1, links.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (signal.aborted) throw new ReadError('');
  // A dish whose page turns out to be a list as well counts as not found.
  const failed = links.filter((_, i) => !done[i]?.found.length);
  const found = done.flatMap((d) => d?.found ?? []);
  if (!found.length) throw new ReadError('None of those pages could be read. Check your connection, or open one and paste its link.', true);
  return { found, odd: done.flatMap((d) => d?.odd ?? []), ...(failed.length ? { missed: failed } : {}) };
}

export async function readRecipe(source: Source, known: Ingredient[], signal: AbortSignal, progress: Progress, how: HowMany = 'auto'): Promise<ReadDone> {
  if (source.kind === 'links') return readLinks(source.links, known, signal, progress);
  if (source.kind === 'link') return readLink(source.url, source.caption, known, signal, progress, how);
  if (source.kind === 'text') return withVideo(sort(source.text, known, source.link ?? '', () => new ReadError('No recipe was found in that text. Include the ingredients and the steps.'), how), source.video);
  const read = (await textIn(source.media, signal, progress)).map(repairText);
  const unsure = read.flatMap((r) => r.unsure);
  const text = joinPages(read.map((r) => r.text.split('\n'))).join('\n');
  if (signal.aborted) throw new ReadError('');
  const video = source.media.some((m) => m.video);
  const done = sort(text, known, source.link, () => new ReadError(text.trim()
    ? `There’s text in that ${video ? 'video' : 'picture'}, but it doesn’t look like a recipe. Get closer, or crop to the ingredients and steps.`
    : video ? 'No text was found in that video. Muss Kuba reads the words on screen, not the sound. Paste its caption instead.'
      : 'No text was found in that picture. Muss Kuba reads written recipes, but can’t recognize a dish from a photo of the food.'), how, read.map((r) => r.text));
  if (!unsure.length) return done;
  // A line that broke in two was joined since, and lost its full stop.
  const plain = (l: string) => l.replace(/[.,;]+$/, '');
  const lines = done.found.flatMap((f) => f.draft.ingredients.split('\n'));
  // Remarks are gone from the list by now.
  const tidy = (u: string) => tidyLine(u, known);
  return { ...done, unsure: [...new Set(unsure.map((u) => lines.find((l) => plain(l) === plain(u) || l.startsWith(`${plain(u)} `)) ?? lines.find((l) => plain(l) === plain(tidy(u))) ?? u))] };
}
