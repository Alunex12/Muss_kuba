import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { createEngine, dietExcludes, type Engine, type Overrides, type Preferences } from '@musskuba/core';
import { addImportRoutes, type ImportOptions } from './import/routes.ts';
import type { DeviceState, Store } from './store.ts';

const id = { type: 'string', minLength: 1, maxLength: 80 } as const;
const ids = { type: 'array', items: id, maxItems: 300, uniqueItems: true } as const;
const prefs = {
  type: 'object',
  required: ['diets', 'avoid', 'cuisines', 'maxMinutes', 'servings', 'staples'],
  additionalProperties: false,
  properties: {
    diets: { type: 'array', items: { enum: Object.keys(dietExcludes) }, uniqueItems: true },
    avoid: ids, cuisines: ids, staples: ids,
    maxMinutes: { type: ['integer', 'null'], minimum: 1, maximum: 1440 },
    servings: { type: 'integer', minimum: 1, maximum: 24 },
  },
} as const;

export async function buildApp(store: Store, { logger = false, imports }: { logger?: boolean; imports?: ImportOptions } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger, bodyLimit: 64 * 1024, ajv: { customOptions: { coerceTypes: false, allowUnionTypes: true } } });
  await app.register(cors, { origin: true, methods: ['GET', 'POST', 'PUT'] });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  // Ingredients and swap rules are small, so each server keeps them in memory
  // and reloads when the catalog version changes. Recipes are looked up in the store.
  let cached: { version: string; engine: Engine } | undefined;
  const engine = async (): Promise<Engine> => {
    const version = await store.version();
    if (cached?.version !== version) cached = { version, engine: createEngine(await store.catalog()) };
    return cached.engine;
  };

  const device = async (req: FastifyRequest): Promise<string> => {
    const token = req.headers.authorization?.match(/^Bearer (\S{20,100})$/)?.[1];
    const found = token && (await store.deviceFor(token));
    if (!found) throw Object.assign(new Error('Unknown device token'), { statusCode: 401 });
    return found;
  };

  app.get('/health', async () => ({ ok: true, imports: !!imports, catalog: await store.version() }));

  app.get('/v1/catalog', async (req, reply) => {
    const { catalog } = await engine();
    const etag = `"${catalog.version}"`;
    reply.header('etag', etag).header('cache-control', 'public, max-age=300, stale-while-revalidate=86400');
    if (req.headers['if-none-match'] === etag) return reply.code(304).send();
    return catalog;
  });

  app.post<{ Body: { pantry: string[]; prefs: Preferences; favorites?: string[]; limit?: number } }>('/v1/suggestions', {
    schema: {
      body: {
        type: 'object', required: ['pantry', 'prefs'], additionalProperties: false,
        properties: { pantry: ids, prefs, favorites: ids, limit: { type: 'integer', minimum: 1, maximum: 50 } },
      },
    },
  }, async (req) => {
    const { pantry, prefs: p, favorites, limit = 20 } = req.body;
    const e = await engine();
    const known = new Set(e.catalog.ingredients.map((i) => i.id));
    const home = pantry.filter((x) => known.has(x));
    const recipes = await store.candidates(e.reach([...new Set([...home, ...p.staples])]), p.maxMinutes, 300);
    return {
      suggestions: e.suggest(home, p, { limit, recipes, ...(favorites ? { favorites } : {}) }).map((s) => ({
        recipeId: s.recipe.id, title: s.recipe.title, minutes: s.recipe.minutes, score: Number(s.score.toFixed(3)),
        missing: s.missing.map((l) => l.amounts[0]?.id ?? l.line.id),
        swaps: s.swaps.map((l) => ({ from: l.line.id, to: l.amounts.map((a) => a.id), note: l.sub?.note })),
      })),
    };
  });

  app.post<{ Params: { id: string }; Body: { pantry: string[]; prefs: Preferences; servings?: number; overrides?: Overrides } }>('/v1/recipes/:id/resolve', {
    schema: {
      body: {
        type: 'object', required: ['pantry', 'prefs'], additionalProperties: false,
        properties: {
          pantry: ids, prefs, servings: { type: 'integer', minimum: 1, maximum: 24 },
          overrides: { type: 'object', maxProperties: 50, additionalProperties: id },
        },
      },
    },
  }, async (req, reply) => {
    const recipe = await store.recipe(req.params.id);
    if (!recipe) return reply.code(404).send({ error: 'Not Found', message: 'No recipe with that id' });
    const e = await engine();
    const { pantry, prefs: p, servings = p.servings, overrides } = req.body;
    const resolved = e.resolve(recipe, pantry, p, { servings, ...(overrides ? { overrides } : {}) });
    return { ...resolved, steps: e.steps(resolved) };
  });

  app.post('/v1/devices', { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } }, async (_req, reply) =>
    reply.code(201).send(await store.createDevice()));

  app.get('/v1/state', async (req, reply) => (await store.readState(await device(req))) ?? reply.code(204).send());

  app.put<{ Body: DeviceState }>('/v1/state', {
    schema: {
      body: {
        type: 'object', required: ['updatedAt', 'pantry', 'favorites', 'prefs'], additionalProperties: false,
        properties: { updatedAt: { type: 'integer', minimum: 0 }, pantry: ids, favorites: ids, prefs },
      },
    },
  }, async (req, reply) => {
    // A clock far in the future would block every later write.
    if (req.body.updatedAt > Date.now() + 5 * 60_000) return reply.code(400).send({ error: 'Bad Request', message: 'updatedAt is in the future' });
    return store.writeState(await device(req), req.body);
  });

  if (imports) await addImportRoutes(app, { ...imports, device, catalog: async () => (await engine()).catalog.ingredients });

  return app;
}
