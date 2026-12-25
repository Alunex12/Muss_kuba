import type { Catalog } from '@musskuba/core';
import { storage } from './storage';
import { useApp, type Saved } from './store';

export const API = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const TOKEN = 'musskuba/token';
const CATALOG = 'musskuba/catalog';

export async function call(path: string, init: RequestInit = {}, token?: string, wait = 8000): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  init.signal?.addEventListener('abort', () => stop.abort());
  try {
    return await fetch(`${API}${path}`, {
      ...init, signal: stop.signal,
      headers: { ...(typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
    });
  } finally { clearTimeout(timer); }
}

async function refreshCatalog() {
  const cached = await storage.getItem(CATALOG);
  if (cached) useApp.getState().useCatalog(JSON.parse(cached) as Catalog);
  const res = await call('/v1/catalog', { headers: { 'if-none-match': `"${useApp.getState().engine.catalog.version}"` } });
  if (res.status !== 200) return;
  const text = await res.text();
  useApp.getState().useCatalog(JSON.parse(text) as Catalog);
  await storage.setItem(CATALOG, text);
}

export async function deviceToken(): Promise<string | undefined> {
  const known = await storage.getItem(TOKEN);
  if (known) return known;
  const res = await call('/v1/devices', { method: 'POST' });
  if (res.status !== 201) return undefined;
  const { token } = (await res.json()) as { token: string };
  await storage.setItem(TOKEN, token);
  return token;
}

const snapshot = (): Saved => {
  const { pantry, favorites, prefs, updatedAt } = useApp.getState();
  return { pantry, favorites, prefs, updatedAt };
};

/**
 * Does nothing without EXPO_PUBLIC_API_URL: the app is complete offline.
 * With it, the catalog refreshes at launch and the kitchen, saved recipes and preferences are backed up.
 * Failures are silent on purpose, since nothing on screen depends on the network.
 */
export function startSync(): () => void {
  if (!API) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sentAt = 0;

  const push = async () => {
    try {
      const token = await deviceToken();
      const mine = snapshot();
      if (!token || mine.updatedAt === sentAt) return;
      const res = await call('/v1/state', { method: 'PUT', body: JSON.stringify(mine) }, token);
      if (!res.ok) return;
      const current = (await res.json()) as Saved;
      sentAt = current.updatedAt;
      if (current.updatedAt > useApp.getState().updatedAt) useApp.getState().replace(current);
    } catch { /* offline: the next change tries again */ }
  };

  refreshCatalog().catch(() => {}).then(push);
  const stop = useApp.subscribe((now, before) => {
    if (now.updatedAt === before.updatedAt) return;
    clearTimeout(timer);
    timer = setTimeout(push, 1500);
  });
  return () => { stop(); clearTimeout(timer); };
}
