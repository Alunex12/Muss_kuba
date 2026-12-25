import multipart from '@fastify/multipart';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { readAnswer, readingPrompt, type Ingredient, type Platform, type Reading } from '@musskuba/core';
import type { Reader } from './claude.ts';
import { ImportError } from './errors.ts';
import { fetchPublic, type Fetcher } from './fetch.ts';
import { askForMore, readLink } from './links.ts';
import { framesOf, sniff, type Picture } from './media.ts';

export interface ImportOptions {
  read: Reader;
  /** Imports allowed per device and for everyone, per day. Each one costs money. */
  perDevice?: number;
  perDay?: number;
  metaToken?: string;
  get?: Fetcher;
}

const MB = 1024 * 1024;
export const limits = { pictures: 6, pictureBytes: 7 * MB, videoBytes: 60 * MB };

export async function addImportRoutes(app: FastifyInstance, o: ImportOptions & {
  device: (req: FastifyRequest) => Promise<string>;
  catalog: () => Promise<Ingredient[]>;
}) {
  const { read, perDevice = 20, perDay = 200, get = fetchPublic, metaToken, device, catalog } = o;
  await app.register(multipart, { limits: { files: limits.pictures, fileSize: limits.videoBytes, fields: 2, fieldSize: 20_000, parts: limits.pictures + 2 } });

  let day = '';
  let used = new Map<string, number>();
  let total = 0;
  const spend = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; used = new Map(); total = 0; }
    const mine = used.get(id) ?? 0;
    if (mine >= perDevice || total >= perDay) throw new ImportError('limit', 'That’s the limit for reading recipes today. You can still type one in.');
    used.set(id, mine + 1);
    total += 1;
  };

  const answer = async (id: string, reading: Reading, pictures: Picture[], source = '', platform?: Platform) => {
    const known = await catalog();
    spend(id);
    const result = readAnswer(await read(readingPrompt(reading, known), pictures), known, source);
    if (result.ok) return { draft: result.draft, note: result.note };
    if (platform) throw askForMore(platform);
    throw new ImportError('not_found', `No complete recipe found. ${result.reason || 'Make sure the ingredients and steps are both included.'}`);
  };

  const rate = { rateLimit: { max: 10, timeWindow: '1 minute' } };

  app.setErrorHandler((error, req, reply) => {
    if (error instanceof ImportError) return reply.code(error.statusCode).send({ error: error.code, message: error.message });
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) { req.log.error(error); return reply.code(500).send({ error: 'Internal Server Error', message: 'Something went wrong' }); }
    if (status === 413) return reply.code(413).send({ error: 'bad_input', message: 'That file is too large. Videos can be up to 60 MB.' });
    return reply.code(status).send({ error: (error as Error).name, message: (error as Error).message });
  });

  app.post<{ Body: { url?: string; text?: string } }>('/v1/import', {
    config: rate,
    schema: {
      body: {
        type: 'object', additionalProperties: false, anyOf: [{ required: ['url'] }, { required: ['text'] }],
        properties: { url: { type: 'string', maxLength: 2000 }, text: { type: 'string', maxLength: 30_000 } },
      },
    },
  }, async (req) => {
    const id = await device(req);
    const text = req.body.text?.trim() ?? '';
    if (!req.body.url) {
      if (text.length < 20) throw new ImportError('bad_input', 'Paste the whole recipe, with ingredients and steps.');
      return answer(id, { kind: 'text', text }, []);
    }
    const link = await readLink(req.body.url, text, get, metaToken);
    return answer(id, link.reading, [], link.url, link.platform);
  });

  app.post('/v1/import/media', { config: rate, bodyLimit: limits.videoBytes + MB }, async (req) => {
    const id = await device(req);
    if (!req.isMultipart()) throw new ImportError('bad_input', 'Send pictures or a video.');
    const pictures: Picture[] = [];
    let video: Buffer | undefined;
    let caption = '';
    for await (const part of req.parts()) {
      if (part.type === 'field') { if (part.fieldname === 'caption') caption = String(part.value).trim(); continue; }
      const data = await part.toBuffer();
      const type = sniff(data);
      if (!type) throw new ImportError('bad_input', 'Use JPEG, PNG or WebP pictures, or an MP4 or MOV video.');
      if (type === 'video') video = data;
      else if (data.length > limits.pictureBytes) throw new ImportError('bad_input', 'One of the pictures is too large.');
      else pictures.push({ type, data });
    }
    if (video) return answer(id, { kind: 'frames', ...(caption ? { caption } : {}) }, await framesOf(video));
    if (!pictures.length) throw new ImportError('bad_input', 'Add at least one picture.');
    return answer(id, { kind: 'pictures' }, pictures);
  });
}
