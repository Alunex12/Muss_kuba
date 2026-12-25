import type { OwnRecipe } from '@musskuba/core';
import { use, type Db } from './claude';
import { useApp } from './store';

/**
 * On the published page, keeps added recipes in the viewer's private storage so they follow them
 * between devices. Each recipe is one document. This device's copy is a cache that works without it.
 */
export function startCloud(): () => void {
  let stopped = false;
  const stops: (() => void)[] = [];

  (async () => {
    const [db, user] = await Promise.all([use('db', 60_000), use('user', 60_000)]);
    const id = db && user && (await user.id());
    if (!db || !id || stopped) return;
    const path = `data/users/${id}`;
    stops.push(db.collection(path).onSnapshot((snap) => {
      if (snap.metadata.fromCache) return;
      const remote = snap.docs.flatMap((d) => read(d.data()?.recipe));
      // The server decides about recipes it has seen. Ones it hasn't are kept and sent.
      const waiting = useApp.getState().own.filter((o) => !o.synced);
      const ids = new Set(waiting.map((o) => o.recipe.id));
      useApp.getState().setOwn([...remote.filter((o) => !ids.has(o.recipe.id)), ...waiting]);
      push(db, path);
    }, () => {}));
    stops.push(useApp.subscribe((now, before) => {
      if (now.own === before.own) return;
      push(db, path);
    }));
    stops.push(onRemove((gone) => { db.doc(`${path}/${gone}`).delete().catch(() => {}); }));
  })().catch(() => {});

  return () => { stopped = true; stops.forEach((s) => s()); };
}

const removed = new Set<(id: string) => void>();
const onRemove = (f: (id: string) => void) => { removed.add(f); return () => removed.delete(f); };
export const deleteFromCloud = (id: string) => removed.forEach((f) => f(id));

const sending = new Set<string>();
function push(db: Db, path: string) {
  for (const o of useApp.getState().own) {
    const id = o.recipe.id;
    if (o.synced || sending.has(id)) continue;
    sending.add(id);
    // Saved as text: ingredient names are used as keys inside, and those can hold any character.
    db.doc(`${path}/${id}`).set({ recipe: JSON.stringify({ ...o, synced: true }) }).then(() => {
      sending.delete(id);
      const { own, setOwn } = useApp.getState();
      // If it was edited while sending, leave it marked so the newer copy goes out next.
      if (own.includes(o)) setOwn(own.map((x) => (x === o ? { ...o, synced: true } : x)));
      else if (own.some((x) => x.recipe.id === id)) push(db, path);
      else deleteFromCloud(id);
    }, () => { sending.delete(id); });
  }
}

function read(text: unknown): OwnRecipe[] {
  try {
    const o = JSON.parse(String(text)) as OwnRecipe;
    return o.recipe?.id && Array.isArray(o.recipe.lines) && Array.isArray(o.ingredients) ? [{ ...o, synced: true }] : [];
  } catch { return []; }
}
