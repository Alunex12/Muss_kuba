import { bundledCatalog } from '@musskuba/core';
import { buildApp } from './app.ts';
import { claudeReader } from './import/claude.ts';
import { memoryStore, postgresStore } from './store.ts';

const url = process.env.DATABASE_URL;
const store = url ? postgresStore(url) : memoryStore(bundledCatalog);
const key = process.env.ANTHROPIC_API_KEY;
const imports = key ? {
  read: claudeReader({ key, ...(process.env.ANTHROPIC_MODEL ? { model: process.env.ANTHROPIC_MODEL } : {}) }),
  perDevice: Number(process.env.IMPORTS_PER_DEVICE ?? 20),
  perDay: Number(process.env.IMPORTS_PER_DAY ?? 200),
  ...(process.env.META_OEMBED_TOKEN ? { metaToken: process.env.META_OEMBED_TOKEN } : {}),
} : undefined;
const app = await buildApp(store, { logger: true, ...(imports ? { imports } : {}) });
if (!key) app.log.warn('ANTHROPIC_API_KEY is not set: reading recipes from photos and links is off');
if (!url) app.log.warn('DATABASE_URL is not set: using the in-memory store, nothing will be saved');

await app.listen({ port: Number(process.env.PORT ?? 8787), host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); await store.close(); process.exit(0); });
}
