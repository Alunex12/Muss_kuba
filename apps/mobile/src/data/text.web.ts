import { layout, mergeFrames, mergeReadings, readGrid, type TextLine } from '@musskuba/core';
import { ReadError } from './errors';
import { stillsOf, type Media } from './pictures';
import type { Progress } from './text';

interface Box { x0: number; y0: number; x1: number; y1: number }
interface Line { confidence: number; bbox: Box; words: { text: string; bbox: Box; confidence: number }[] }
interface Worker { setParameters(p: object): Promise<unknown>; recognize(image: Blob, options: object, output: object): Promise<{ data: { blocks: { paragraphs: { lines: Line[] }[] }[] | null } }> }
declare global { interface Window { openTextReader?: () => Promise<Worker> } }

/** The preview page brings its own text reader (see tools/preview.mjs). It runs in this browser, like ML Kit does on the phone. */
let worker: Promise<Worker> | undefined;
const reader = () => {
  if (!window.openTextReader) throw new ReadError('Pictures can’t be read in this browser. Paste the recipe’s text instead.');
  worker ??= window.openTextReader().catch((e: unknown) => { worker = undefined; console.error(e); throw new ReadError('The text reader didn’t load. Reload the page and try again, or paste the recipe’s text.'); });
  return worker;
};

async function linesOf(image: Blob, loose = false): Promise<TextLine[]> {
  const { data } = await (await reader()).recognize(image, {}, { blocks: true, text: false });
  const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  return lines.filter((l) => loose || l.confidence > 45).flatMap((l) => {
    // This reader joins text across columns, so a wide gap between words starts a new line.
    const out: TextLine[] = [];
    for (const { text, bbox, confidence } of l.words) {
      if (loose && confidence < 30) continue;
      const [y, h] = loose ? [bbox.y0, bbox.y1 - bbox.y0] : [l.bbox.y0, l.bbox.y1 - l.bbox.y0];
      const last = out.at(-1);
      if (last && bbox.x0 - (last.x + last.w) < Math.max(h, last.h) * (loose ? 0.9 : 1.6)) {
        last.text += ` ${text}`;
        last.w = bbox.x1 - last.x;
        const top = Math.min(last.y, y);
        last.h = Math.max(last.y + last.h, y + h) - top;
        last.y = top;
      } else out.push({ text, x: bbox.x0, y, w: bbox.x1 - bbox.x0, h });
    }
    return out;
  });
}

/** Labels under photos are small, so they are read enlarged. */
async function enlarged(image: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  const scale = Math.min(3, 2300 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
}

export async function textIn(media: Media[], signal: AbortSignal, progress: Progress): Promise<string[]> {
  const video = media.find((m) => m.video);
  const images = video ? await stillsOf(video) : media.flatMap((m) => m.blob ?? []);
  const all: string[][] = [];
  for (const [i, image] of images.entries()) {
    if (signal.aborted) break;
    progress(i, images.length);
    const lines = await linesOf(image);
    let rows = layout(lines);
    // Loose words on a busy frame, or labels under photos, aren't seen as a page of text. Look again for scattered words.
    const none = !rows.some((r) => /\p{L}{3}/u.test(r));
    if (none || (!video && (readGrid(lines) || lines.filter((l) => /^\W*\(/.test(l.text) || /\([^)]*\d[^)]*\)?$/.test(l.text)).length > 3))) {
      const w = await reader();
      await w.setParameters({ tessedit_pageseg_mode: '11' });
      if (none) rows = layout(await linesOf(image));
      else {
        const big = await enlarged(image);
        const loose = await linesOf(big, true);
        // Line by line, it also finds white words on a dark label.
        await w.setParameters({ tessedit_pageseg_mode: '6' });
        rows = readGrid(mergeReadings(loose, await linesOf(big, true))) ?? rows;
      }
      await w.setParameters({ tessedit_pageseg_mode: '3' });
    }
    all.push(rows);
  }
  return video ? [mergeFrames(all).join('\n')] : all.map((r) => r.join('\n'));
}
