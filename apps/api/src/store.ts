import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import type { Catalog, Ingredient, Preferences, Recipe, Substitution } from '@musskuba/core';

/** What a phone keeps in sync: small, and replaced whole. The newest write wins. */
export interface DeviceState {
  updatedAt: number;
  pantry: string[];
  favorites: string[];
  prefs: Preferences;
}

export interface Store {
  catalog(): Promise<Catalog>;
  version(): Promise<string>;
  recipe(id: string): Promise<Recipe | undefined>;
  /** Recipes with at least one core ingredient in `reach`, best overlap first. */
  candidates(reach: string[], maxMinutes: number | null, limit: number): Promise<Recipe[]>;
  createDevice(): Promise<{ token: string }>;
  deviceFor(token: string): Promise<string | undefined>;
  readState(device: string): Promise<DeviceState | undefined>;
  /** Saves if newer than what is stored, and returns whichever is current. */
  writeState(device: string, state: DeviceState): Promise<DeviceState>;
  close(): Promise<void>;
}

const hash = (token: string) => createHash('sha256').update(token).digest();
const newToken = () => randomBytes(32).toString('base64url');

/** For local development and tests: no database needed, nothing survives a restart. */
export function memoryStore(catalog: Catalog): Store {
  const devices = new Map<string, string>();
  const states = new Map<string, DeviceState>();
  return {
    catalog: async () => catalog,
    version: async () => catalog.version,
    recipe: async (id) => catalog.recipes.find((r) => r.id === id),
    candidates: async (reach, maxMinutes, limit) => {
      const home = new Set(reach);
      return catalog.recipes
        .filter((r) => (maxMinutes === null || r.minutes <= maxMinutes) && r.lines.some((l) => l.role === 'core' && home.has(l.id)))
        .map((r) => ({ r, n: r.lines.filter((l) => home.has(l.id)).length }))
        .sort((a, b) => b.n - a.n)
        .slice(0, limit)
        .map((x) => x.r);
    },
    createDevice: async () => {
      const token = newToken();
      devices.set(hash(token).toString('hex'), randomUUID());
      return { token };
    },
    deviceFor: async (token) => devices.get(hash(token).toString('hex')),
    readState: async (device) => states.get(device),
    writeState: async (device, state) => {
      const old = states.get(device);
      if (old && old.updatedAt >= state.updatedAt) return old;
      states.set(device, state);
      return state;
    },
    close: async () => {},
  };
}

export function postgresStore(connectionString: string): Store {
  const pool = new pg.Pool({ connectionString, max: 10 });
  const docs = async <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    (await pool.query<{ doc: T }>(sql, params)).rows.map((r) => r.doc);
  const version = async () => {
    const { rows } = await pool.query<{ version: string }>('SELECT version FROM catalog_meta');
    if (!rows[0]) throw new Error('The database is empty. Run: npm run seed -w @musskuba/api');
    return rows[0].version;
  };

  return {
    version,
    catalog: async () => {
      const [v, ingredients, recipes, substitutions] = await Promise.all([
        version(),
        docs<Ingredient>('SELECT doc FROM ingredients ORDER BY id'),
        docs<Recipe>('SELECT doc FROM recipes ORDER BY id'),
        docs<Substitution>('SELECT doc FROM substitutions ORDER BY id'),
      ]);
      return { version: v, ingredients, recipes, substitutions };
    },
    recipe: async (id) => (await docs<Recipe>('SELECT doc FROM recipes WHERE id = $1', [id]))[0],
    candidates: (reach, maxMinutes, limit) => docs<Recipe>(
      `SELECT r.doc
         FROM recipes r
         JOIN (SELECT recipe_id, count(*) AS hits, bool_or(role = 'core') AS core
                 FROM recipe_lines WHERE ingredient_id = ANY($1) GROUP BY recipe_id) m ON m.recipe_id = r.id
        WHERE m.core AND ($2::int IS NULL OR r.minutes <= $2)
        ORDER BY m.hits DESC, r.minutes, r.id
        LIMIT $3`,
      [reach, maxMinutes, limit],
    ),
    createDevice: async () => {
      const token = newToken();
      await pool.query('INSERT INTO devices (token_hash) VALUES ($1)', [hash(token)]);
      return { token };
    },
    deviceFor: async (token) =>
      (await pool.query<{ id: string }>('SELECT id FROM devices WHERE token_hash = $1', [hash(token)])).rows[0]?.id,
    readState: async (device) =>
      (await pool.query<{ state: DeviceState }>('SELECT state FROM device_state WHERE device_id = $1', [device])).rows[0]?.state,
    writeState: async (device, state) => {
      const saved = await pool.query<{ state: DeviceState }>(
        `INSERT INTO device_state (device_id, updated_at, state) VALUES ($1, $2, $3)
         ON CONFLICT (device_id) DO UPDATE SET updated_at = excluded.updated_at, state = excluded.state
         WHERE device_state.updated_at < excluded.updated_at
         RETURNING state`,
        [device, state.updatedAt, JSON.stringify(state)],
      );
      if (saved.rows[0]) return saved.rows[0].state;
      return (await pool.query<{ state: DeviceState }>('SELECT state FROM device_state WHERE device_id = $1', [device])).rows[0]!.state;
    },
    close: () => pool.end(),
  };
}

/** Replaces the catalog in one transaction, so readers never see half of it. */
export async function seed(connectionString: string, schemaSql: string, catalog: Catalog): Promise<void> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query('DELETE FROM recipe_lines; DELETE FROM recipes; DELETE FROM substitutions; DELETE FROM ingredients; DELETE FROM catalog_meta');
    await client.query('INSERT INTO catalog_meta (version) VALUES ($1)', [catalog.version]);
    await client.query(`INSERT INTO ingredients (id, doc) SELECT d->>'id', d FROM jsonb_array_elements($1::jsonb) d`, [JSON.stringify(catalog.ingredients)]);
    await client.query(
      `INSERT INTO recipes (id, minutes, cuisine, doc)
       SELECT d->>'id', (d->>'minutes')::int, d->>'cuisine', d FROM jsonb_array_elements($1::jsonb) d`, [JSON.stringify(catalog.recipes)]);
    await client.query(
      `INSERT INTO recipe_lines (recipe_id, ingredient_id, role)
       SELECT d->>'id', l->>'id', l->>'role' FROM jsonb_array_elements($1::jsonb) d, jsonb_array_elements(d->'lines') l`, [JSON.stringify(catalog.recipes)]);
    await client.query(`INSERT INTO substitutions (id, for_id, doc) SELECT d->>'id', d->>'for', d FROM jsonb_array_elements($1::jsonb) d`, [JSON.stringify(catalog.substitutions)]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    await client.end();
  }
}
