import { translateText, type Lang } from '@musskuba/core';
import type { Piece } from './translations.ts';

/** modules/recipe-translator. */
export interface Native {
  downloaded(): Promise<string[]>;
  download(from: string, to: string): Promise<void>;
  translate(text: string, from: string, to: string): Promise<string>;
}

/** Without a connection, a download waits instead of failing. */
const PATIENCE = 3 * 60_000;

export function createTranslators(native: Native, patience = PATIENCE) {
  return {
    /** The languages this phone still has to download. English comes with the translator. */
    async missing(from: Lang, to: Lang): Promise<Lang[]> {
      const has = await native.downloaded();
      return [from, to].filter((l) => l !== 'en' && !has.includes(l));
    },
    async download(from: Lang, to: Lang): Promise<void> {
      let wait: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, fail) => { wait = setTimeout(() => fail(new Error('The download took too long')), patience); });
      try { await Promise.race([native.download(from, to), late]); } finally { clearTimeout(wait); }
    },
    /** One after the other, telling each as it is done. */
    async all(pieces: Piece[], to: Lang, done: (text: string, translated: string) => void, stopped: () => boolean): Promise<void> {
      for (const { text, from } of pieces) {
        if (stopped()) return;
        done(text, await translateText(text, from, to, (t) => native.translate(t, from, to)));
      }
    },
  };
}
