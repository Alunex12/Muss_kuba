/** Carries a message that can be shown as it is. `more` means pasting the caption or adding pictures would help. */
export class ReadError extends Error {
  readonly more: boolean;
  constructor(message: string, more = false) {
    super(message);
    this.more = more;
  }
}
