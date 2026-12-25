import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ImportError } from './errors.ts';

const run = promisify(execFile);

export interface Picture { type: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'; data: Buffer }

/** Goes by the file's first bytes, not by the name or type the sender claims. */
export function sniff(b: Buffer): Picture['type'] | 'video' | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (/^GIF8[79]a/.test(b.toString('latin1', 0, 6))) return 'image/gif';
  if (b.toString('latin1', 4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(b.toString('latin1', 8, 12))) return 'video';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'video';
  return null;
}

export const MAX_SECONDS = 180;
export const FRAMES = 14;

/** Evenly spaced stills, so on-screen text is caught from start to finish. The file is deleted straight after. */
export async function framesOf(video: Buffer): Promise<Picture[]> {
  const dir = await mkdtemp(join(tmpdir(), 'musskuba-'));
  try {
    const input = join(dir, 'in');
    await writeFile(input, video);
    // Only plain files in formats phones record, so a crafted file can't make ffmpeg open anything else.
    const guard = ['-protocol_whitelist', 'file', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm'];
    const { stdout } = await run('ffprobe', ['-v', 'error', ...guard, '-show_entries', 'format=duration', '-of', 'csv=p=0', input], { timeout: 15_000 });
    const seconds = Number(stdout.trim());
    if (!(seconds > 0)) throw new Error('no duration');
    if (seconds > MAX_SECONDS + 1) throw new ImportError('bad_input', `Use a video of up to ${MAX_SECONDS / 60} minutes.`);
    await run('ffmpeg', [
      '-v', 'error', ...guard, '-i', input, '-an', '-sn', '-dn', '-vf', `fps=${FRAMES / seconds},scale=1024:1024:force_original_aspect_ratio=decrease`,
      '-frames:v', String(FRAMES), '-q:v', '4', join(dir, 'f%02d.jpg'),
    ], { timeout: 60_000 });
    const files = (await readdir(dir)).filter((f) => f.endsWith('.jpg')).sort();
    if (!files.length) throw new Error('no frames');
    return await Promise.all(files.map(async (f) => ({ type: 'image/jpeg' as const, data: await readFile(join(dir, f)) })));
  } catch (e) {
    if (e instanceof ImportError) throw e;
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new ImportError('busy', 'Videos can’t be read right now. Add a few screenshots of it instead.');
    throw new ImportError('bad_input', 'That video couldn’t be read. Try another copy, or add a few screenshots of it.');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
