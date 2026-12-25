/** What the app should offer next. `message` is written for the person using it. */
export type ImportCode = 'need_more' | 'not_found' | 'bad_input' | 'busy' | 'limit';

export class ImportError extends Error {
  readonly code: ImportCode;
  readonly statusCode: number;
  constructor(code: ImportCode, message: string) {
    super(message);
    this.code = code;
    this.statusCode = { need_more: 422, not_found: 422, bad_input: 400, busy: 503, limit: 429 }[code];
  }
}
