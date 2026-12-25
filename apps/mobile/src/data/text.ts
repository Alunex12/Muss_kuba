import ExpoMlkitOcr from 'expo-mlkit-ocr';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { arrange, mergeFrames } from '@musskuba/core';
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
  const pages: string[] = [];
  for (const [i, m] of media.entries()) {
    if (signal.aborted) break;
    progress(i, media.length);
    pages.push(...await rowsOf(m.uri));
  }
  return pages.join('\n');
}

/** Captions usually stay up for a second or two, so a still every 1.5 s catches them. */
async function textInVideo(video: Media, signal: AbortSignal, progress: Progress): Promise<string> {
  const length = video.seconds && video.seconds > 0 ? video.seconds : 60;
  const count = Math.min(40, Math.max(6, Math.ceil(length / 1.5)));
  const frames: string[][] = [];
  let opened = 0;
  for (let i = 0; i < count && !signal.aborted; i += 1) {
    progress(i, count);
    try {
      const still = await getThumbnailAsync(video.uri, { time: Math.round(((i + 0.5) * length * 1000) / count), quality: 0.9 });
      opened += 1;
      frames.push(await rowsOf(still.uri));
    } catch { /* past the end, or a frame that can't be decoded */ }
  }
  if (!opened && !signal.aborted) throw new ReadError('That video couldn’t be opened. Try another copy, or add a few screenshots of it.');
  return mergeFrames(frames).join('\n');
}
