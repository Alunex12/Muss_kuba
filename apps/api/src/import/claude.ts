import { answerSchema } from '@musskuba/core';
import { ImportError } from './errors.ts';
import type { Picture } from './media.ts';

/** Takes a prompt and pictures, returns the parsed answer. Tests pass their own. */
export type Reader = (prompt: string, pictures: Picture[]) => Promise<unknown>;

const busy = () => new ImportError('busy', 'Recipes can’t be read right now. Try again in a minute, or type it in.');

export const claudeReader = ({ key, model = 'claude-sonnet-5-6' }: { key: string; model?: string }): Reader => async (prompt, pictures) => {
  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(110_000),
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify({
        model, max_tokens: 8000,
        output_config: { format: { type: 'json_schema', schema: answerSchema } },
        messages: [{
          role: 'user',
          content: [
            ...pictures.map((p) => ({ type: 'image', source: { type: 'base64', media_type: p.type, data: p.data.toString('base64') } })),
            { type: 'text', text: prompt },
          ],
        }],
      }),
    });
  } catch { throw busy(); }
  if (!res.ok) {
    // The details are for whoever runs the server, never for the app.
    console.error(`Claude API ${res.status}: ${(await res.text()).slice(0, 500)}`);
    throw busy();
  }
  const message = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
  if (message.stop_reason === 'refusal') return { found: false, reason: 'This one couldn’t be read.' };
  const text = message.content?.filter((c) => c.type === 'text').map((c) => c.text).join('') ?? '';
  try { return JSON.parse(text) as unknown; } catch { throw busy(); }
};
