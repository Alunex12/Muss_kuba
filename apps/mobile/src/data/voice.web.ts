import * as Speech from 'expo-speech';
import type { Phone } from './handsfree';
import type { EarStatus } from './voice';

/** A browser can read aloud. Its speech recognition may send sound to a server, so the preview doesn't listen. */
export const earStatus = async (): Promise<EarStatus> => 'none';
export const askForMicrophone = earStatus;
export const downloadEnglish = async (): Promise<void> => {};
export const phone: Phone = {
  say: (text, done) => { try { Speech.speak(text, { language: 'en-US', onDone: done, onError: done }); } catch { done(); } },
  hush: () => { try { Speech.stop(); } catch { /* nothing was said */ } },
  hear: (_, ended) => ended('service-not-allowed'),
  deaf: () => {},
  later: (run, ms) => { const t = setTimeout(run, ms); return () => clearTimeout(t); },
};
