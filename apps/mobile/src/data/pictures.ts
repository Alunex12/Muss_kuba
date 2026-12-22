import { Platform } from 'react-native';

export interface Picture { blob: Blob; url: string }
const wrap = (files: Iterable<File>): Picture[] => [...files].filter((f) => f.type.startsWith('image/')).map((blob) => ({ blob, url: URL.createObjectURL(blob) }));

export const canPick = Platform.OS === 'web';

export function pickPictures(done: (p: Picture[]) => void) {
  if (!canPick) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp,image/gif';
  input.multiple = true;
  input.onchange = () => { done(wrap(input.files ?? [])); input.remove(); };
  // Safari only fires `change` for inputs that are in the page.
  input.style.display = 'none';
  document.body.append(input);
  input.click();
}

/** Lets a screenshot be pasted straight from the clipboard. */
export function onPastePictures(done: (p: Picture[]) => void): () => void {
  if (!canPick) return () => {};
  const listen = (e: ClipboardEvent) => {
    const found = wrap(e.clipboardData?.files ?? []);
    if (found.length) { e.preventDefault(); done(found); }
  };
  document.addEventListener('paste', listen);
  return () => document.removeEventListener('paste', listen);
}
