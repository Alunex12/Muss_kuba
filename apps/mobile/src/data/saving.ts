/** Whether the last save to the phone worked. Kept apart from the store, because saving is what the store does. */
let failed = false;
const listeners = new Set<(failed: boolean) => void>();
export function reportSave(ok: boolean): void {
  if (failed === !ok) return;
  failed = !ok;
  listeners.forEach((f) => f(failed));
}
export function onSaveChange(f: (failed: boolean) => void): () => void {
  listeners.add(f);
  f(failed);
  return () => { listeners.delete(f); };
}
