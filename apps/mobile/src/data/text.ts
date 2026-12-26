import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
// By name: this package has no default export, and TypeScript doesn't notice when one is imported anyway.
import { recognizeText } from 'expo-mlkit-ocr';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { layout, mergeFrames, readScore, readVideo, rowsFromTwo, splitWide, straighten, type TextLine } from '@musskuba/core';
import { ReadError } from './errors';
import type { Media } from './pictures';

/**
 * Reads text with Google ML Kit, whose model ships inside the app: it works offline and nothing is uploaded.
 * The browser version is in text.web.ts.
 */
async function linesOf(uri: string): Promise<TextLine[]> {
  const found = await recognizeText(uri);
  return straighten(found.blocks.flatMap((b) => b.lines.flatMap((l) => {
    const words = l.elements.filter((e) => e.boundingBox.width).map((e) => ({ text: e.text, x: e.boundingBox.x, y: e.boundingBox.y, w: e.boundingBox.width, h: e.boundingBox.height }));
    const line = { text: l.text, x: l.boundingBox.x ?? 0, y: l.boundingBox.y ?? 0, w: l.boundingBox.width ?? 0, h: l.boundingBox.height ?? 0 };
    const parts = splitWide([{ ...line, parts: words }]);
    return parts.length > 1 ? parts : [{ ...line, words }];
  })));
}
const rowsOf = async (uri: string) => layout(await linesOf(uri));

export type Progress = (done: number, of: number) => void;

async function changed(uri: string, how: (c: ReturnType<typeof ImageManipulator.manipulate>) => void): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  how(context);
  return (await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.95 })).uri;
}

/** Reads a picture twice, at two sizes, because the mistakes differ. Turns it when it seems to lie on its side. */
async function readPicture(picture: Media, stopped: () => boolean): Promise<string[]> {
  let uri = picture.uri;
  let lines = await linesOf(uri);
  const score = (l: TextLine[]) => readScore(l.map((x) => x.text));
  if (score(lines) < 3) {
    for (const angle of [90, 270, 180]) {
      if (stopped()) return layout(lines);
      const turned = await changed(picture.uri, (c) => c.rotate(angle));
      const again = await linesOf(turned);
      if (score(again) > score(lines) + 2) { lines = again; uri = turned; if (score(lines) >= 6) break; }
    }
  }
  if (stopped() || !lines.length) return layout(lines);
  try {
    // The turned copy can have its width and height swapped, so its own size is asked for.
    const context = ImageManipulator.manipulate(uri);
    const { width } = await context.renderAsync();
    const small = Math.round(width * 0.7);
    return rowsFromTwo(lines, await linesOf(await changed(uri, (c) => c.resize({ width: small }))), small / width);
  } catch { return layout(lines); }
}

/** The text of each picture, or of the whole video. */
export async function textIn(media: Media[], signal: AbortSignal, progress: Progress): Promise<string[]> {
  const video = media.find((m) => m.video);
  if (video) return [await textInVideo(video, signal, progress)];
  const pages: string[] = [];
  for (const [i, m] of media.entries()) {
    if (signal.aborted) break;
    progress(i, media.length);
    try { pages.push((await readPicture(m, () => signal.aborted)).join('\n')); } catch (e) { throw new ReadError(`The text reader couldn’t read that picture. Try a screenshot of it. (${reason(e)})`); }
  }
  return pages;
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, ' ').slice(0, 140);
const pause = (ms: number) => new Promise((done) => { setTimeout(done, ms); });

/** Takes the exact moment asked for. The older way below only finds the nearest key frame, which can be seconds away. */
async function exactFrames(uri: string) {
  const player: VideoPlayer = createVideoPlayer(uri);
  player.muted = true;
  // Videos shared from another app don't say how long they are. The player finds out once it has opened the file.
  for (let i = 0; i < 15 && !(player.duration > 0); i += 1) await pause(200);
  return {
    seconds: player.duration > 0 ? player.duration : undefined,
    async grab(ms: number): Promise<string> {
      const [still] = await player.generateThumbnailsAsync(ms / 1000, { maxWidth: 1600, maxHeight: 1600 });
      if (!still) throw new Error('no frame');
      try { return (await (await ImageManipulator.manipulate(still).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.92 })).uri; } finally { still.release(); }
    },
    close: () => { try { player.release(); } catch { /* already gone */ } },
  };
}

async function textInVideo(video: Media, signal: AbortSignal, progress: Progress): Promise<string> {
  let exact: Awaited<ReturnType<typeof exactFrames>> | null = null;
  try {
    exact = await exactFrames(video.uri).catch(() => null);
    const length = video.seconds ?? exact?.seconds;
    if (length && length > 181) throw new ReadError('Use a video of up to 3 minutes. Trim it to the part with the recipe.');
    const grab = async (time: number) => {
      if (exact) try { return await exact.grab(time); } catch { /* some formats only open the older way */ }
      return (await getThumbnailAsync(video.uri, { time, quality: 0.92 })).uri;
    };
    return mergeFrames(await readVideo(length, grab, rowsOf, () => signal.aborted, progress)).join('\n');
  } catch (e) {
    if (e instanceof ReadError) throw e;
    throw new ReadError(`That video couldn’t be read. Try another copy, or add a few screenshots of it. (${reason(e)})`);
  } finally { exact?.close(); }
}
