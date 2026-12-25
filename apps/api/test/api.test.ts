import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { bundledCatalog, defaultPreferences as prefs } from '@musskuba/core';
import { buildApp } from '../src/app.ts';
import { memoryStore, postgresStore, seed, type Store } from '../src/store.ts';

/** The same checks run on both stores. Postgres joins in when TEST_DATABASE_URL is set. */
const stores: [string, () => Promise<Store>][] = [['memory', async () => memoryStore(bundledCatalog)]];
const url = process.env.TEST_DATABASE_URL;
if (url) stores.push(['postgres', async () => {
  await seed(url, await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'), bundledCatalog);
  return postgresStore(url);
}]);

for (const [name, open] of stores) describe(`api on ${name}`, () => {
  let store: Store;
  let app: FastifyInstance;
  before(async () => { store = await open(); app = await buildApp(store); });
  after(async () => { await app.close(); await store.close(); });

  test('catalog is cacheable', async () => {
    const first = await app.inject('/v1/catalog');
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().recipes.length, bundledCatalog.recipes.length);
    const again = await app.inject({ url: '/v1/catalog', headers: { 'if-none-match': first.headers.etag as string } });
    assert.equal(again.statusCode, 304);
  });

  test('suggestions find recipes reachable only through a swap', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/suggestions', payload: { pantry: ['tofu', 'noodles', 'soy_sauce', 'garlic', 'ginger', 'bell_pepper'], prefs } });
    assert.equal(res.statusCode, 200);
    const hit = res.json().suggestions.find((s: { recipeId: string }) => s.recipeId === 'chicken-noodles');
    assert.deepEqual(hit.missing, []);
    assert.deepEqual(hit.swaps[0].to, ['tofu']);
  });

  test('resolve returns tailored steps, and 404 for unknown recipes', async () => {
    const body = { pantry: ['shrimp', 'noodles', 'soy_sauce'], prefs, servings: 4 };
    const res = await app.inject({ method: 'POST', url: '/v1/recipes/chicken-noodles/resolve', payload: body });
    assert.match(res.json().steps[2].text, /shrimp until pink/);
    assert.equal((await app.inject({ method: 'POST', url: '/v1/recipes/nope/resolve', payload: body })).statusCode, 404);
  });

  test('bad input is rejected', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/suggestions', payload: { pantry: 'egg', prefs } });
    assert.equal(res.statusCode, 400);
  });

  test('state needs a token, and the newest write wins', async () => {
    assert.equal((await app.inject('/v1/state')).statusCode, 401);
    const { token } = (await app.inject({ method: 'POST', url: '/v1/devices' })).json();
    const headers = { authorization: `Bearer ${token}` };
    assert.equal((await app.inject({ url: '/v1/state', headers })).statusCode, 204);
    const put = (updatedAt: number, favorites: string[]) =>
      app.inject({ method: 'PUT', url: '/v1/state', headers, payload: { updatedAt, favorites, pantry: ['egg'], prefs } });
    assert.deepEqual((await put(200, ['shakshuka'])).json().favorites, ['shakshuka']);
    assert.deepEqual((await put(100, [])).json().favorites, ['shakshuka']);
    assert.deepEqual((await app.inject({ url: '/v1/state', headers })).json().favorites, ['shakshuka']);
    assert.equal((await put(Date.now() + 1e9, [])).statusCode, 400);
  });
});
