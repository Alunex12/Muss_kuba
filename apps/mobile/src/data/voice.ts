import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as Ears } from 'expo-speech-recognition';
import { commandIn } from '@musskuba/core';
import type { Phone } from './handsfree';

/**
 * The phone's own voice and its own speech recognition. The sound never leaves the phone:
 * Android can only promise that from version 13 on and with the language installed, so voice commands are offered there and nowhere else.
 */

/** ready: can listen. ask: nobody has asked for the microphone yet. denied: it was refused. model: English has to be downloaded once. none: this phone can only read aloud. */
export type EarStatus = 'ready' | 'ask' | 'denied' | 'model' | 'none';

let lang = 'en-US';

export async function earStatus(): Promise<EarStatus> {
  try {
    if (Platform.OS !== 'android' || Number(Platform.Version) < 33 || !Ears.supportsOnDeviceRecognition()) return 'none';
    const p = await Ears.getMicrophonePermissionsAsync();
    if (!p.granted) return p.canAskAgain ? 'ask' : 'denied';
    const { installedLocales } = await Ears.getSupportedLocales({});
    const english = installedLocales.filter((x) => /^en\b/i.test(x));
    if (!english.length) return 'model';
    lang = english.find((x) => /^en[-_]US$/i.test(x)) ?? english[0]!;
    return 'ready';
  } catch { return 'none'; }
}
export async function askForMicrophone(): Promise<EarStatus> {
  try { await Ears.requestMicrophonePermissionsAsync(); } catch { return 'none'; }
  return earStatus();
}
/** Android shows its own window or downloads it by itself. */
export async function downloadEnglish(): Promise<void> { try { await Ears.androidTriggerOfflineModelDownload({ locale: 'en-US' }); } catch { /* the screen still says what is missing */ } }

let forget = () => {};
export const phone: Phone = {
  say: (text, done) => Speech.speak(text, { language: 'en-US', onDone: done, onError: done }),
  hush: () => { Speech.stop().catch(() => {}); },
  hear: (heard, ended) => {
    forget();
    let over = false;
    let error: string | undefined;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const end = () => { if (over) return; over = true; clearTimeout(wait); forget(); ended(error); };
    const subs = [
      Ears.addListener('result', (e) => { if (!e.isFinal) return; const c = e.results.map((r) => commandIn(r.transcript)).find((x) => x !== null); if (c) heard(c); }),
      // "end" follows an error. If it doesn't, this ends it.
      Ears.addListener('error', (e) => { error = e.error; wait = setTimeout(end, 1000); }),
      Ears.addListener('end', end),
    ];
    forget = () => { subs.forEach((x) => x.remove()); forget = () => {}; };
    try {
      Ears.start({ lang, continuous: true, interimResults: false, requiresOnDeviceRecognition: true, addsPunctuation: false, contextualStrings: ['next', 'repeat', 'back', 'set a timer for', 'how long is left', 'I have no'] });
    } catch { error = 'client'; end(); }
  },
  deaf: () => { try { Ears.abort(); } catch { /* it wasn't listening */ } },
  later: (run, ms) => { const t = setTimeout(run, ms); return () => clearTimeout(t); },
};
