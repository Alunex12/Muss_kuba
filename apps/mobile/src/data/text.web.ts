import { arrange, joinPages, mergeFrames, type TextLine } from '@musskuba/core';
import { ReadError } from './errors';
import { stillsOf, type Media } from './pictures';
import type { Progress } from './text';

interface Box { x0: number; y0: number; x1: number; y1: number }
interface Line { confidence: number; bbox: Box; words: { text: string; bbox: Box }[] }
interface Worker { setParameters(p: object): Promise<unknown>; recognize(image: Blob, options: object, output: object): Promise<{ data: { blocks: { paragraphs: { lines: Line[] }[] }[] | null } }> }
declare global { interface Window { openTextReader?: () => Promise<Worker> } }

/** The preview page brings its own text reader (see tools/preview.mjs). It runs in this browser, like ML Kit does on the phone. */
let worker: Promise<Worker> | undefined;
const reader = () => {
  if (!window.openTextReader) throw new ReadError('Pictures can’t be read in this browser. Paste the recipe’s text instead.');
  worker ??= window.openTextReader().catch((e: unknown) => { worker = undefined; console.error(e); throw new ReadError('The text reader didn’t load. Reload the page and try again, or paste the recipe’s text.'); });
  return worker;
};

async function rowsOf(image: Blob): Promise<string[]> {
  const { data } = await (await reader()).recognize(image, {}, { blocks: true, text: false });
  const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  return arrange(lines.filter((l) => l.confidence > 45).flatMap((l) => {
    // This reader joins text across columns, so a wide gap between words starts a new line.
    const h = l.bbox.y1 - l.bbox.y0;
    const out: TextLine[] = [];
    for (const { text, bbox } of l.words) {
      const last = out.at(-1);
      if (last && bbox.x0 - (last.x + last.w) < h * 1.6) { last.text += ` ${text}`; last.w = bbox.x1 - last.x; }
      else out.push({ text, x: bbox.x0, y: l.bbox.y0, w: bbox.x1 - bbox.x0, h });
    }
    return out;
  }));
}

export async function textIn(media: Media[], signal: AbortSignal, progress: Progress): Promise<string> {
  const video = media.find((m) => m.video);
  const images = video ? await stillsOf(video) : media.flatMap((m) => m.blob ?? []);
  const all: string[][] = [];
  for (const [i, image] of images.entries()) {
    if (signal.aborted) break;
    progress(i, images.length);
    let rows = await rowsOf(image);
    if (!rows.some((r) => /\p{L}{3}/u.test(r))) {
      // A word or two on a busy frame isn't seen as a page of text, so look again for scattered words.
      const w = await reader();
      await w.setParameters({ tessedit_pageseg_mode: '11' });
      rows = await rowsOf(image);
      await w.setParameters({ tessedit_pageseg_mode: '3' });
    }
    all.push(rows);
  }
  return (video ? mergeFrames(all) : joinPages(all)).join('\n');
}
