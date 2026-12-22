/** The parts of the published page's runtime this app uses. Absent on phones and in local development. */
export interface SampleOptions { images?: Blob[]; signal?: AbortSignal; webSearch?: boolean; cache?: boolean }
export interface Sample {
  json(input: string, options?: SampleOptions): Promise<unknown>;
  limits(): Promise<{ images?: { maxCount: number; maxInputBytes: number; mediaTypes: string[] }; webSearch?: unknown }>;
}
export interface Snap { id: string; data(): Record<string, unknown> | undefined }
export interface Db {
  collection(path: string): { onSnapshot(next: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, error?: (e: unknown) => void): () => void };
  doc(path: string): { set(data: object): Promise<unknown>; delete(): Promise<unknown> };
}
export interface User { id(): Promise<string | null> }
interface Names { sample: Sample; db: Db; user: User }

/** Resolves null when the page can't have it, or when nothing answers in time. */
export async function use<K extends keyof Names>(name: K, wait = 12_000): Promise<Names[K] | null> {
  const runtime = (globalThis as { claude?: { use?(n: string): Promise<unknown> } }).claude;
  if (!runtime?.use) return null;
  const late = new Promise<null>((done) => setTimeout(() => done(null), wait));
  return Promise.race([runtime.use(name) as Promise<Names[K] | null>, late]).catch(() => null);
}
