import { readFile } from 'node:fs/promises';
import { bundledCatalog } from '@musskuba/core';
import { seed } from './store.ts';

const url = process.env.DATABASE_URL;
if (!url) { console.error('Set DATABASE_URL first.'); process.exit(1); }
await seed(url, await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'), bundledCatalog);
console.log(`Seeded catalog ${bundledCatalog.version}: ${bundledCatalog.recipes.length} recipes, ${bundledCatalog.ingredients.length} ingredients, ${bundledCatalog.substitutions.length} substitutions`);
