import { bundledCatalog } from '@musskuba/core';
import { buildApp } from './app.ts';
import { memoryStore, postgresStore } from './store.ts';

const url = process.env.DATABASE_URL;
const store = url ? postgresStore(url) : memoryStore(bundledCatalog);
const app = await buildApp(store, { logger: true });
if (!url) app.log.warn('DATABASE_URL is not set: using the in-memory store, nothing will be saved');

await app.listen({ port: Number(process.env.PORT ?? 8787), host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); await store.close(); process.exit(0); });
}
