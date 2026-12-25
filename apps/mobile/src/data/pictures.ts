import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { ReadError } from './errors';

/** A photo or video ready to send. `blob` is only set in a browser. The browser version is in pictures.web.ts. */
export interface Media { uri: string; name: string; type: string; video: boolean; seconds?: number; width?: number; blob?: Blob }

/**
 * Phone photos can be HEIC and far larger than text reading needs, and pictures saved from the web are often too small for it:
 * ML Kit wants letters at least 16 px high. So everything ends up between 1800 and 2400 px on its long side.
 */
export async function shrink(uri: string, width?: number, height?: number): Promise<Media> {
  const image = ImageManipulator.manipulate(uri);
  const opened = width && height ? null : await image.renderAsync();
  const [w, h] = [width || opened!.width, height || opened!.height];
  const long = Math.max(w, h);
  const goal = long > 2400 ? 2400 : long < 1800 ? Math.min(1800, long * 3) : 0;
  if (goal) image.resize(h > w ? { height: Math.round(goal) } : { width: Math.round(goal) });
  const saved = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  return { uri: saved.uri, width: saved.width, name: 'photo.jpg', type: 'image/jpeg', video: false };
}

export function checkVideo(uri: string, type?: string | null, ms?: number | null): Media {
  if (ms && ms > 181_000) throw new ReadError('Use a video of up to 3 minutes. Trim it to the part with the recipe.');
  return { uri, name: 'video', type: type ?? 'video/mp4', video: true, ...(ms ? { seconds: ms / 1000 } : {}) };
}

const ready = (r: Picker.ImagePickerResult) => Promise.all((r.assets ?? []).map(async (a) =>
  a.type === 'video' ? checkVideo(a.uri, a.mimeType, a.duration) : shrink(a.uri, a.width, a.height)));

export const choose = async (): Promise<Media[]> =>
  ready(await Picker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: 6, orderedSelection: true, quality: 1 }));

export async function takePhoto(): Promise<Media[]> {
  const { granted } = await Picker.requestCameraPermissionsAsync();
  if (!granted) throw new ReadError('Muss Kuba can’t use the camera. Allow it in your phone’s settings, or choose a photo instead.');
  return ready(await Picker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
}

/** A small square picture for an ingredient's icon, as text so it is saved with the ingredient. */
export async function iconPhoto(): Promise<string | null> {
  const { assets } = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const found = assets?.[0];
  if (!found) return null;
  const side = Math.min(found.width, found.height);
  const image = ImageManipulator.manipulate(found.uri).crop({ originX: (found.width - side) / 2, originY: (found.height - side) / 2, width: side, height: side }).resize({ width: 144, height: 144 });
  const { base64 } = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  return base64 ? `data:image/jpeg;base64,${base64}` : null;
}

/** Pasting files is a browser thing. */
export const onPaste = (_done: (m: Media[]) => void): (() => void) => () => {};
/** Only browsers need this. Phones take stills in text.ts. */
export const stillsOf = async (_video: Media): Promise<Blob[]> => [];
