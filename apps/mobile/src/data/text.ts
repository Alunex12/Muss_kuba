import ExpoMlkitOcr from 'expo-mlkit-ocr';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { arrange, joinPages, mergeFrames, readVideo } from '@musskuba/core';
import { ReadError } from './errors';
import type { Media } from './pictures';

/**
 * Reads text with Google ML Kit, whose model ships inside the app: it works offline and nothing is uploaded.
 * The browser version is in text.web.ts.
 */
async function rowsOf(uri: string): Promise<string[]> {
  const found = await ExpoMlkitOcr.recognizeText(uri);
  return arrange(found.blocks.flatMap((b) => b.lines.map((l) => ({
    text: l.text, x: l.boundingBox.x ?? 0, y: l.boundingBox.y ?? 0, w: l.boundingBox.width ?? 0, h: l.boundingBox.height ?? 0,
  }))));
}

export type Progress = (done: number, of: number) => void;

export async function textIn(media: Media[], signal: AbortSignal, progress: Progress): Promise<string> {
  const video = media.find((m) => m.video);
  if (video) return textInVideo(video, signal, progress);
  const pages: string[][] = [];
  for (const [i, m] of media.entries()) {
    if (signal.aborted) break;
    progress(i, media.length);
    pages.push(await rowsOf(m.uri));
  }
  return joinPages(pages).join('\n');
}

async function textInVideo(video: Media, signal: AbortSignal, progress: Progress): Promise<string> {
  try {
    const frames = await readVideo(video.seconds, (time) => getThumbnailAsync(video.uri, { time, quality: 0.8 }), (still) => rowsOf(still.uri), () => signal.aborted, progress);
    return mergeFrames(frames).join('\n');
  } catch { throw new ReadError('That video couldn’t be opened. Try another copy, or add a few screenshots of it.'); }
}
