import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { ReadError } from './errors';

/** A photo or video ready to send. `blob` is only set in a browser. The browser version is in pictures.web.ts. */
export interface Media { uri: string; name: string; type: string; video: boolean; blob?: Blob }

const MAX_VIDEO = 60 * 1024 * 1024;

/** Phone photos are several MB and sometimes HEIC. A 1600 px JPEG keeps small print readable and uploads fast. */
export async function shrink(uri: string, width?: number, height?: number): Promise<Media> {
  const image = ImageManipulator.manipulate(uri);
  if (!width || !height || Math.max(width, height) > 1600) image.resize(width && height && height > width ? { height: 1600 } : { width: 1600 });
  const saved = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, name: 'photo.jpg', type: 'image/jpeg', video: false };
}

export function checkVideo(uri: string, type?: string | null, size?: number | null, ms?: number | null): Media {
  if (size && size > MAX_VIDEO) throw new ReadError('That video is over 60 MB. Trim it, or add a few screenshots instead.');
  if (ms && ms > 181_000) throw new ReadError('Use a video of up to 3 minutes. Trim it to the part with the recipe.');
  return { uri, name: 'video.mp4', type: type ?? 'video/mp4', video: true };
}

const ready = (r: Picker.ImagePickerResult) => Promise.all((r.assets ?? []).map(async (a) =>
  a.type === 'video' ? checkVideo(a.uri, a.mimeType, a.fileSize, a.duration) : shrink(a.uri, a.width, a.height)));

export const choose = async (): Promise<Media[]> =>
  ready(await Picker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: 6, orderedSelection: true, quality: 1 }));

export async function takePhoto(): Promise<Media[]> {
  const { granted } = await Picker.requestCameraPermissionsAsync();
  if (!granted) throw new ReadError('Muss Kuba can’t use the camera. Allow it in your phone’s settings, or choose a photo instead.');
  return ready(await Picker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
}

/** Pasting files is a browser thing. */
export const onPaste = (_done: (m: Media[]) => void): (() => void) => () => {};
export const canPaste = false;

/** Stills are taken on the server for phones, which send the whole video. */
export const stillsOf = async (_video: Media, _count: number): Promise<Blob[]> => [];
