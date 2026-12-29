import type { Command } from '@musskuba/core';

/**
 * Reads steps aloud and listens for a word, never both at once: otherwise the phone would obey its own voice.
 * No package in here, so every order of events can be tested. voice.ts connects it to the phone.
 */
export type Problem = 'microphone' | 'language' | 'failed';
export interface HandsFreeState { on: boolean; reading: boolean; /** The person wants voice commands. */ listen: boolean; /** The microphone is on right now. */ hearing: boolean; problem: Problem | null }
export interface Phone {
  say(text: string, done: () => void): void;
  hush(): void;
  /** Starts the microphone. `heard` may come many times, `ended` once. */
  hear(heard: (command: Command) => void, ended: (error?: string) => void): void;
  deaf(): void;
  later(run: () => void, ms: number): () => void;
}

const FATAL: Record<string, Problem> = { 'not-allowed': 'microphone', 'service-not-allowed': 'microphone', 'language-not-supported': 'language' };
const NORMAL = new Set(['no-speech', 'speech-timeout', 'aborted', 'nomatch']);

export function createHandsFree(phone: Phone, changed: (s: HandsFreeState) => void, act: (c: Command) => void) {
  let s: HandsFreeState = { on: false, reading: false, listen: false, hearing: false, problem: null };
  let text = '';
  /** Something still has to be read, because it had to wait or was interrupted. */
  let owed = false;
  let quiet = false;
  let turn = 0;
  let ear = 0;
  /** The microphone was told to stop and hasn't said so yet. A new start before that would fail. */
  let closing = false;
  let failures = 0;
  let cancel = () => {};

  const set = (part: Partial<HandsFreeState>) => { s = { ...s, ...part }; changed(s); };
  const closeEar = () => {
    cancel();
    if (!s.hearing) return;
    closing = true;
    const mine = ++ear;
    set({ hearing: false });
    phone.deaf();
    // Some phones never confirm.
    cancel = phone.later(() => { if (closing && ear === mine) { closing = false; openEar(); } }, 1500);
  };
  const openEar = () => {
    if (!s.on || !s.listen || s.reading || s.hearing || quiet || closing) return;
    cancel();
    const mine = ++ear;
    set({ hearing: true });
    phone.hear((c) => { if (ear === mine && s.hearing) { failures = 0; act(c); } }, (error) => {
      if (closing) { closing = false; cancel(); openEar(); return; }
      if (ear !== mine) return;
      set({ hearing: false });
      if (error && FATAL[error]) { set({ listen: false, problem: FATAL[error] }); return; }
      failures = error && !NORMAL.has(error) ? failures + 1 : 0;
      if (failures >= 5) { failures = 0; set({ listen: false, problem: 'failed' }); return; }
      cancel = phone.later(openEar, 300 + failures * 1000);
    });
  };
  const read = (what: string) => {
    const mine = ++turn;
    closeEar();
    phone.hush();
    if (quiet) { owed = true; set({ reading: false }); return; }
    owed = false;
    set({ reading: true });
    phone.say(what, () => { if (turn !== mine) return; set({ reading: false }); openEar(); });
  };
  const stop = () => { turn++; closeEar(); phone.hush(); };

  return {
    turnOn(step: string) { text = step; failures = 0; set({ on: true, problem: null }); read(text); },
    turnOff() { stop(); owed = false; set({ on: false, reading: false, listen: false, problem: null }); },
    /** The step on screen changed. */
    show(step: string) { if (step === text) return; text = step; if (s.on) read(text); },
    repeat() { if (s.on) read(text); },
    /** A short answer, such as "That was the last step". */
    tell(words: string) { if (s.on) read(words); },
    listen(on: boolean, problem: Problem | null = null) { set({ listen: on && s.on, problem }); if (s.listen) openEar(); else closeEar(); },
    /** An alarm is ringing, or this screen isn't in front: no voice and no microphone. */
    quiet(on: boolean) {
      if (on === quiet) return;
      quiet = on;
      if (!s.on) return;
      if (on) { owed = owed || s.reading; stop(); set({ reading: false }); } else if (owed) read(text); else openEar();
    },
    state: () => s,
  };
}
export type HandsFree = ReturnType<typeof createHandsFree>;
