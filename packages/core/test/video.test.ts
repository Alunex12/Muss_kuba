import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRecipe, bundledCatalog, clock, createEngine, draftsFromPage, emptyDraft, pageVideo, tidyVideo, videoAddress, videoAt, videoSite, type Video } from '../src/index.ts';

const page = 'https://a.fr/soup/';
const YT = 'https://www.youtube.com/watch?v=abcdefghijk';
const url = (raw: unknown) => videoAddress(raw, page)?.url ?? null;
const recipe = { '@type': 'Recipe', name: 'Soup', recipeIngredient: ['200 g lentils'], recipeInstructions: ['Simmer.'] };
const ld = (...x: object[]) => x.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('');
const videoOf = (html: string) => draftsFromPage(html, page)[0]!.video;

test('the many addresses of one video become the one people can open', () => {
  for (const u of ['https://www.youtube.com/embed/abcdefghijk?feature=oembed', '//www.youtube-nocookie.com/embed/abcdefghijk', 'https://youtu.be/abcdefghijk?t=3', 'http://youtube.com/watch?x=1&v=abcdefghijk', 'https://m.youtube.com/shorts/abcdefghijk']) assert.equal(url(u), YT, u);
  assert.equal(url('https://player.vimeo.com/video/12345?h=ab12cd'), 'https://vimeo.com/12345/ab12cd');
  assert.equal(url('https://www.dailymotion.com/embed/video/x8abc'), 'https://www.dailymotion.com/video/x8abc');
  assert.deepEqual(videoAddress('/media/soup.mp4?x=1', page), { url: 'https://a.fr/media/soup.mp4?x=1', file: true });
});

test('addresses that aren’t a video are refused', () => {
  for (const u of ['javascript:alert(1)', 'blob:https://a.fr/1', 'data:video/mp4;base64,AA', '', null, 7, 'https://www.youtube.com/embed/videoseries?list=PL1', 'https://www.youtube.com/@cook', 'https://user:pw@a.fr/x.mp4']) assert.equal(url(u), null, String(u));
  // Another site that only mentions YouTube isn't YouTube.
  assert.equal(videoSite({ url: 'https://evil.com/youtube.com/watch?v=abcdefghijk', title: '' }), 'evil.com');
});

test('a recipe keeps its video, with title, length and key moments', () => {
  const video = { '@type': 'VideoObject', name: 'Soup &amp; bread', duration: 'PT4M5S', embedUrl: 'https://www.youtube.com/embed/abcdefghijk', hasPart: [{ '@type': 'Clip', name: 'Simmer', startOffset: '95' }, { '@type': 'Clip', name: 'Chop', startOffset: 10 }, { '@type': 'Clip', name: 'After the end', startOffset: 900 }] };
  const want: Video = { url: YT, title: 'Soup & bread', seconds: 245, moments: [{ at: 10, name: 'Chop' }, { at: 95, name: 'Simmer' }] };
  assert.deepEqual(videoOf(ld({ ...recipe, video })), want);
  assert.deepEqual(videoOf(ld({ '@graph': [{ ...recipe, video: { '@id': '#v' } }, { ...video, '@id': '#v' }] })), want);
  assert.deepEqual(videoOf(ld(recipe, video)), want);
});

test('moments come from steps, timed descriptions and timed transcripts, and are never made up', () => {
  const at = (video: object, more = {}) => videoOf(ld({ ...recipe, ...more, video: { '@type': 'VideoObject', name: 'x', contentUrl: 'https://a.fr/x.mp4', ...video } }))!.moments;
  assert.deepEqual(at({}, { recipeInstructions: [{ '@type': 'HowToStep', text: 'Chop it.', video: { '@type': 'Clip', startOffset: 5 } }, { '@type': 'HowToStep', text: 'Fry it.', video: { '@type': 'Clip', name: 'Frying', startOffset: 30 } }] }), [{ at: 5, name: 'Chop it.' }, { at: 30, name: 'Frying' }]);
  assert.deepEqual(at({ description: 'My soup.\n0:00 Intro\n1:05 - Chop the onion\n1:02:03 Serve' }), [{ at: 0, name: 'Intro' }, { at: 65, name: 'Chop the onion' }, { at: 3723, name: 'Serve' }]);
  assert.deepEqual(at({ description: '0:10 قطع البصل\n(1:20) – Égoutter le riz' }), [{ at: 10, name: 'قطع البصل' }, { at: 80, name: 'Égoutter le riz' }]);
  assert.equal(at({ description: 'Ready at 12:30 for lunch.' }), undefined);
  assert.equal(at({ transcript: 'Hello. Chop the onion. Fry it.' }), undefined);
  const long = at({ transcript: ['0:01 Hello everyone', ...Array.from({ length: 30 }, (_, i) => `${i + 1}:00 Add thing ${i}`)].join('\n') })!;
  assert.equal(long.length, 12);
  assert.ok(long.every((m) => m.name.startsWith('Add')));
});

test('finds a player in the page, and not one in an ad, a comment or a suggestion', () => {
  const player = '<iframe data-src="https://www.youtube.com/embed/abcdefghijk" src="about:blank" title="YouTube video player"></iframe>';
  assert.deepEqual(pageVideo(`<h1>Soup</h1><div>${player}</div>`, page), { url: YT, title: '' });
  for (const name of ['data-cmp-src', 'data-lazy-src', 'data-litespeed-src']) assert.equal(pageVideo(`<iframe src="about:blank" ${name}="https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&amp;x=1"></iframe>`, page)?.url, YT, name);
  assert.equal(pageVideo('<lite-youtube videoid="abcdefghijk" title="My soup"></lite-youtube>', page)?.title, 'My soup');
  assert.equal(pageVideo('<video controls><source src="soup.mp4"></video>', page)?.url, 'https://a.fr/soup/soup.mp4');
  for (const html of [`<div class="ad">${player}</div>`, `<div id="comments">${player}</div>`, `<aside>${player}</aside>`, `<h2>You may also like</h2><div>${player}</div>`, '<video autoplay muted loop src="bg.mp4"></video>', '<iframe src="https://maps.example.com/x"></iframe>', '<iframe src="https://player.vimeo.com/video/12?background=1"></iframe>']) assert.equal(pageVideo(html, page), undefined, html);
});

test('with several recipes, each has only the video it names itself', () => {
  const html = ld({ ...recipe, name: 'A' }, { ...recipe, name: 'B', video: { '@type': 'VideoObject', contentUrl: '/b.mp4' } }) + '<iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>';
  assert.deepEqual(draftsFromPage(html, page).map((d) => d.video?.url), [undefined, 'https://a.fr/b.mp4']);
});

test('reads a video marked in the page itself', () => {
  const html = `<div itemscope itemtype="https://schema.org/Recipe"><h1 itemprop="name">Soup</h1><p itemprop="recipeIngredient">200 g lentils</p><p itemprop="recipeIngredient">1 onion</p><div itemprop="recipeInstructions"><p>Chop.</p><p>Simmer.</p></div>
    <div itemprop="video" itemscope itemtype="https://schema.org/VideoObject"><meta itemprop="name" content="Making soup"><meta itemprop="duration" content="PT50S"><meta itemprop="contentUrl" content="https://a.fr/s.mp4"></div></div>`;
  assert.deepEqual(videoOf(html), { url: 'https://a.fr/s.mp4', file: true, title: 'Making soup', seconds: 50 });
  assert.equal(draftsFromPage(html, page)[0]!.title, 'Soup');
});

test('opens a video at a moment where the site allows it', () => {
  const v = (u: string): Video => ({ url: u, title: '' });
  assert.equal(videoAt(v(YT), 95), `${YT}&t=95s`);
  assert.equal(videoAt(v('https://vimeo.com/1'), 95), 'https://vimeo.com/1#t=95s');
  assert.equal(videoAt(v('https://www.dailymotion.com/video/x8'), 95), 'https://www.dailymotion.com/video/x8?start=95');
  assert.equal(videoAt(v('https://b.fr/player/1'), 95), null);
  assert.deepEqual([videoSite(v(YT)), videoSite(v('https://www.b.fr/x'))], ['YouTube', 'b.fr']);
  assert.deepEqual([clock(5), clock(245), clock(3723)], ['0:05', '4:05', '1:02:03']);
});

test('a saved recipe has its video, and a damaged one is dropped without harm', () => {
  const engine = createEngine(bundledCatalog);
  const d = { ...emptyDraft, title: 'Soup', ingredients: '1 onion', steps: 'Chop.' };
  const video: Video = { url: YT, title: 'Soup', seconds: 9, moments: [{ at: 3, name: 'Chop' }] };
  assert.deepEqual(buildRecipe({ ...d, video }, engine, 'a').recipe.video, video);
  assert.equal('video' in buildRecipe(d, engine, 'a').recipe, false);
  for (const bad of [null, 'x', {}, { url: 'javascript:alert(1)', title: 'x' }, { url: 4 }]) { assert.equal(tidyVideo(bad), undefined); assert.equal(buildRecipe({ ...d, video: bad as never }, engine, 'a').recipe.video, undefined); }
  assert.deepEqual(tidyVideo({ url: YT, title: 5, seconds: 'x', moments: [{ at: 'x', name: 'a' }, { at: 2, name: 'b' }] }), { url: YT, title: '', moments: [{ at: 2, name: 'b' }] });
});
