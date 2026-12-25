import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { answerSchema, buildRecipe, bundledCatalog, createEngine } from '@musskuba/core';
import { buildApp } from '../src/app.ts';
import { claudeReader } from '../src/import/claude.ts';
import type { Picture } from '../src/import/media.ts';
import { fetchPublic, isPublic, type Page } from '../src/import/fetch.ts';
import { memoryStore } from '../src/store.ts';

const good = {
  found: true, reason: '', basis: 'written', title: 'Lemon garlic chicken', minutes: 25, servings: 2, cuisine: 'Greek',
  ingredients: [
    { name: 'chicken thighs', qty: 400, unit: 'g', id: 'chicken', category: 'protein', traits: ['meat'], role: 'core', job: 'main' },
    { name: 'lemon', qty: 1, unit: 'pcs', id: 'lemon', category: 'fruit', traits: [], role: 'support', job: 'acid' },
    { name: 'za’atar', qty: 1, unit: 'tbsp', id: 'made_up', category: 'spices', traits: [], role: 'support', job: 'aromatic' },
  ],
  steps: ['Fry the chicken thighs for 12 minutes, until there is no pink inside.', 'Add the lemon and za’atar.'], missing: '',
};

const setup = async (o: { answer?: unknown; pages?: Record<string, Partial<Page>>; perDevice?: number } = {}) => {
  const seen: { prompt: string; pictures: Picture[] }[] = [];
  const asked: string[] = [];
  const app = await buildApp(memoryStore(bundledCatalog), {
    imports: {
      perDevice: o.perDevice ?? 20,
      read: async (prompt, pictures) => { seen.push({ prompt, pictures }); return o.answer ?? good; },
      get: async (url) => {
        asked.push(url);
        const hit = Object.entries(o.pages ?? {}).find(([k]) => url.startsWith(k));
        return { url, status: hit ? 200 : 404, type: 'text/html', body: '', ...hit?.[1] };
      },
    },
  });
  const { token } = (await app.inject({ method: 'POST', url: '/v1/devices' })).json();
  const headers = { authorization: `Bearer ${token}` };
  const post = (payload: object) => app.inject({ method: 'POST', url: '/v1/import', headers, payload });
  const media = (files: { name: string; data: Buffer }[], caption?: string) => {
    const b = 'xBOUNDARYx';
    const parts = [
      ...(caption ? [Buffer.from(`--${b}\r\ncontent-disposition: form-data; name="caption"\r\n\r\n${caption}\r\n`)] : []),
      ...files.flatMap((f) => [Buffer.from(`--${b}\r\ncontent-disposition: form-data; name="file"; filename="${f.name}"\r\ncontent-type: application/octet-stream\r\n\r\n`), f.data, Buffer.from('\r\n')]),
      Buffer.from(`--${b}--\r\n`),
    ];
    return app.inject({ method: 'POST', url: '/v1/import/media', headers: { ...headers, 'content-type': `multipart/form-data; boundary=${b}` }, payload: Buffer.concat(parts) });
  };
  return { app, seen, asked, post, media };
};

const dir = mkdtempSync(join(tmpdir(), 'mk-test-'));
const ffmpeg = (out: string, ...args: string[]) => { execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, join(dir, out)]); return readFileSync(join(dir, out)); };
const caption = 'Lemon garlic chicken! 400g chicken thighs, 1 lemon, 1 tbsp zaatar. Fry 12 min, add the lemon &amp; zaatar. #easydinner';

test('a TikTok link is read from its caption, short links included', async () => {
  const t = await setup({ pages: {
    'https://vm.tiktok.com/abc': { url: 'https://www.tiktok.com/@cook/video/123?_t=x' },
    'https://www.tiktok.com/oembed': { type: 'application/json', body: JSON.stringify({ title: caption }) },
  } });
  const res = await t.post({ url: 'https://vm.tiktok.com/abc/' });
  assert.equal(res.statusCode, 200, res.body);
  assert.match(t.asked[1]!, /oembed\?url=https%3A%2F%2Fwww\.tiktok\.com%2F%40cook%2Fvideo%2F123$/);
  assert.match(t.seen[0]!.prompt, /add the lemon & zaatar/);
  const { draft } = res.json();
  assert.equal(draft.source, 'https://vm.tiktok.com/abc/');
  const { recipe } = buildRecipe(draft, createEngine(bundledCatalog), 'own_1');
  assert.equal(recipe.lines[0]!.id, 'chicken');
  assert.equal(recipe.steps[0]!.timer, 12);
  assert.ok(!JSON.stringify(draft).includes('made_up'));
});

test('an Instagram caption is used when Meta includes it, and asked for when it does not', async () => {
  const embed = (inner: string) => ({ 'https://graph.facebook.com/': { type: 'application/json', body: JSON.stringify({ html: `<blockquote><a>View this post on Instagram</a>${inner}<p>A post shared by Cook (@cook)</p></blockquote>` }) } });
  const withText = await setup({ pages: embed(`<p>${caption}</p>`) });
  assert.equal((await withText.post({ url: 'https://www.instagram.com/reel/AbC-1/?igsh=zz' })).statusCode, 200);
  assert.doesNotMatch(withText.seen[0]!.prompt, /shared by/);

  const without = await setup({ pages: embed('') });
  const res = await without.post({ url: 'instagram.com/reel/AbC-1' });
  assert.equal(res.statusCode, 422);
  assert.equal(res.json().error, 'need_more');
  assert.match(res.json().message, /Instagram.*caption box/);
  assert.equal(without.seen.length, 0, 'must not spend a Claude call');

  const pasted = await without.post({ url: 'instagram.com/reel/AbC-1', text: caption });
  assert.equal(pasted.statusCode, 200);
  assert.equal(pasted.json().draft.source, 'https://instagram.com/reel/AbC-1');
});

test('a caption without a recipe leads to the next best option', async () => {
  const t = await setup({ answer: { found: false, reason: 'Recipe in bio' }, pages: { 'https://www.tiktok.com/oembed': { body: JSON.stringify({ title: 'The best chicken you will ever make, full recipe in my bio!!' }) } } });
  const res = await t.post({ url: 'https://www.tiktok.com/@cook/video/1' });
  assert.equal(res.json().error, 'need_more');
});

test('recipe sites are read from their structured data', async () => {
  const ld = { '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe'], name: 'Soup', recipeYield: '4', recipeIngredient: ['250 g red lentils'], recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: 'Simmer <b>18 minutes</b>' }] }] }] };
  const t = await setup({ pages: { 'https://food.example.com/soup': { body: `<nav>Menu</nav><script type="application/ld+json">${JSON.stringify(ld)}</script>` } } });
  assert.equal((await t.post({ url: 'https://food.example.com/soup' })).statusCode, 200);
  assert.match(t.seen[0]!.prompt, /250 g red lentils\nSteps:\nSimmer 18 minutes/);
});

test('photos are passed on, and a dish photo is marked as a guess', async () => {
  const t = await setup({ answer: { ...good, basis: 'guess', missing: 'The marinade can’t be seen.' } });
  const jpg = ffmpeg('p.jpg', '-f', 'lavfi', '-i', 'color=orange:s=64x64', '-frames:v', '1');
  const res = await t.media([{ name: 'dish.jpg', data: jpg }]);
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(t.seen[0]!.pictures[0]!.type, 'image/jpeg');
  assert.match(res.json().note, /best guess.*marinade/);
  assert.equal(buildRecipe(res.json().draft, createEngine(bundledCatalog), 'own_2').recipe.estimated, true);
});

test('a video becomes ordered still frames', async () => {
  const t = await setup();
  const mp4 = ffmpeg('v.mp4', '-f', 'lavfi', '-i', 'testsrc=s=720x1280:r=24:d=6', '-pix_fmt', 'yuv420p');
  const res = await t.media([{ name: 'reel.mp4', data: mp4 }], 'Watch till the end');
  assert.equal(res.statusCode, 200, res.body);
  assert.ok(t.seen[0]!.pictures.length >= 12 && t.seen[0]!.pictures.length <= 14, String(t.seen[0]!.pictures.length));
  assert.match(t.seen[0]!.prompt, /still frames[\s\S]*Watch till the end/);
});

test('files that are not pictures or videos are refused', async () => {
  const t = await setup();
  assert.equal((await t.media([{ name: 'x.jpg', data: Buffer.from('<?php echo 1; ?> not an image') }])).statusCode, 400);
  const fake = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200)]);
  assert.equal((await t.media([{ name: 'x.mp4', data: fake }])).statusCode, 400);
  assert.equal(t.seen.length, 0);
});

test('needs a device token, and stops at the daily limit', async () => {
  const t = await setup({ perDevice: 1 });
  assert.equal((await t.app.inject({ method: 'POST', url: '/v1/import', payload: { text: caption } })).statusCode, 401);
  assert.equal((await t.post({ text: caption })).statusCode, 200);
  assert.equal((await t.post({ text: caption })).json().error, 'limit');
});

test('links can never reach a private network', async () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '2002:7f00:1::']) assert.ok(!isPublic(a), a);
  for (const a of ['1.1.1.1', '2606:4700::1111']) assert.ok(isPublic(a), a);
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://2130706433/', 'https://example.com:8080/']) await assert.rejects(fetchPublic(u), /couldn’t be opened/, u);
  const t = await setup();
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'http://localhost/x', 'https://a:b@example.com/', 'not a link']) assert.equal((await t.post({ url })).statusCode, 400, url);
});

test('the answer schema lists every field as required', () => {
  const walk = (s: Record<string, any>) => {
    if (s.type === 'object') { assert.deepEqual(s.required, Object.keys(s.properties)); assert.equal(s.additionalProperties, false); Object.values(s.properties).forEach((p) => walk(p as Record<string, any>)); }
    if (s.items) walk(s.items);
  };
  walk(answerSchema);
});

test('the Claude request is well formed, and its errors stay on the server', async (t) => {
  const calls: { url: string; init: RequestInit }[] = [];
  let reply = () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"found":false}' }] }));
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => { calls.push({ url, init }); return reply(); });
  t.mock.method(console, 'error', () => {});
  const read = claudeReader({ key: 'k' });
  assert.deepEqual(await read('hello', [{ type: 'image/png', data: Buffer.from('x') }]), { found: false });
  const body = JSON.parse(String(calls[0]!.init.body));
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.deepEqual(body.messages[0].content.map((c: { type: string }) => c.type), ['image', 'text']);
  assert.equal(body.messages[0].content[0].source.data, 'eA==');
  reply = () => new Response('secret detail', { status: 401 });
  await assert.rejects(read('hello', []), (e: Error) => !/secret/.test(e.message));
});
