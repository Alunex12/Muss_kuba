import type { Media } from './pictures';

/** Sample files for the web preview, which carries them beside the page. The phone app has none. */
export interface Example { label: string; files: string[]; type: string }

export const examples: Example[] = process.env.EXPO_PUBLIC_DEMO !== '1' ? [] : [
  { label: 'Long caption, 2 screenshots', files: ['samples/caption-1.jpg', 'samples/caption-2.jpg'], type: 'image/jpeg' },
  { label: '3 bowls in a grid', files: ['samples/bowls.jpg'], type: 'image/jpeg' },
  { label: 'Salad picture', files: ['samples/salad.jpg'], type: 'image/jpeg' },
  { label: '3 sauces in one picture', files: ['samples/sauces.jpg'], type: 'image/jpeg' },
  { label: 'Recipe card', files: ['samples/card.jpg'], type: 'image/jpeg' },
  { label: 'Cookbook page', files: ['samples/page.jpg'], type: 'image/jpeg' },
  { label: 'French recipe', files: ['samples/french.jpg'], type: 'image/jpeg' },
  { label: 'Cooking video', files: ['samples/video.webm'], type: 'video/webm' },
];

export const openExample = ({ files, type }: Example): Promise<Media[]> => Promise.all(files.map(async (file) => {
  const blob = new Blob([await (await fetch(file)).arrayBuffer()], { type });
  return { blob, uri: URL.createObjectURL(blob), name: file, type, video: type.startsWith('video/') };
}));
