import type { Media } from './pictures';

/** Sample files for the web preview, which carries them beside the page. The phone app has none. */
export interface Example { label: string; file: string; type: string }

export const examples: Example[] = process.env.EXPO_PUBLIC_DEMO !== '1' ? [] : [
  { label: 'Recipe card', file: 'samples/card.jpg', type: 'image/jpeg' },
  { label: 'Cookbook page', file: 'samples/page.jpg', type: 'image/jpeg' },
  { label: 'French recipe', file: 'samples/french.jpg', type: 'image/jpeg' },
  { label: 'Cooking video', file: 'samples/video.webm', type: 'video/webm' },
];

export async function openExample({ file, type }: Example): Promise<Media[]> {
  const blob = new Blob([await (await fetch(file)).arrayBuffer()], { type });
  return [{ blob, uri: URL.createObjectURL(blob), name: file, type, video: type.startsWith('video/') }];
}
