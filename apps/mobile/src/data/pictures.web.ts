import { ReadError } from './errors';
import type { Media } from './pictures';

const wrap = (files: Iterable<File>): Media[] => [...files]
  .filter((f) => /^(image|video)\//.test(f.type))
  .map((blob) => ({ blob, uri: URL.createObjectURL(blob), name: blob.name, type: blob.type, video: blob.type.startsWith('video/') }));

const ask = (accept: string, camera: boolean) => new Promise<Media[]>((done) => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  if (camera) input.setAttribute('capture', 'environment');
  else input.multiple = true;
  // Safari only fires `change` for inputs that are in the page.
  input.style.display = 'none';
  const finish = (m: Media[]) => { input.remove(); done(m); };
  input.onchange = () => finish(wrap(input.files ?? []));
  input.oncancel = () => finish([]);
  document.body.append(input);
  input.click();
});

export const choose = () => ask('image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm', false);
export const takePhoto = () => ask('image/*', true);

export async function iconPhoto(): Promise<string | null> {
  const [found] = await ask('image/jpeg,image/png,image/webp', false);
  if (!found?.blob) return null;
  const image = await createImageBitmap(found.blob);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 144, 144);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 144, 144);
  return canvas.toDataURL('image/jpeg', 0.8);
}
/** Links aren't opened in a browser, so there is no cover picture to fetch. */
export const shrink = async (uri: string): Promise<Media> => ({ uri, name: 'photo.jpg', type: 'image/jpeg', video: false });

export function onPaste(done: (m: Media[]) => void): () => void {
  const listen = (e: ClipboardEvent) => {
    const found = wrap(e.clipboardData?.files ?? []);
    if (found.length) { e.preventDefault(); done(found); }
  };
  document.addEventListener('paste', listen);
  return () => document.removeEventListener('paste', listen);
}

const event = (el: HTMLVideoElement, name: string) => new Promise<void>((ok, no) => {
  const timer = setTimeout(() => no(new Error('timeout')), 15_000);
  el.addEventListener(name, () => { clearTimeout(timer); ok(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(timer); no(new Error('unreadable')); }, { once: true });
});

/** Evenly spaced stills, taken in the browser so the video itself never leaves it. */
export async function stillsOf(video: Media): Promise<Blob[]> {
  const el = document.createElement('video');
  el.muted = true;
  el.playsInline = true;
  el.preload = 'auto';
  try {
    const loaded = event(el, 'loadeddata');
    el.src = video.uri;
    await loaded;
    if (!(el.duration > 0) || el.duration > 181) throw new ReadError('Use a video of up to 3 minutes.');
    const count = Math.min(24, Math.max(5, Math.ceil(el.duration / 1.5)));
    const scale = Math.min(1, 1280 / Math.max(el.videoWidth, el.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(el.videoWidth * scale);
    canvas.height = Math.round(el.videoHeight * scale);
    const out: Blob[] = [];
    for (let i = 0; i < count; i += 1) {
      const moved = event(el, 'seeked');
      el.currentTime = (el.duration * (i + 0.5)) / count;
      await moved;
      canvas.getContext('2d')!.drawImage(el, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
      if (blob) out.push(blob);
    }
    return out;
  } catch (e) {
    throw e instanceof ReadError ? e : new ReadError('This browser can’t open that video. Try an MP4, or add a few screenshots of it.');
  } finally { el.removeAttribute('src'); el.load(); }
}
