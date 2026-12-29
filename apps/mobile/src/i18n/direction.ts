import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';
import { storage } from '../data/storage';
import type { Lang } from './tr';

/** The phone's own language: "fr-FR". */
export function phoneLanguage(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().locale || 'en'; } catch { return 'en'; }
}

const TRIED = 'musskuba/direction';
/**
 * Arabic runs from right to left, and Android only turns the screen around when an app starts. So the app starts again, once.
 * True when that is about to happen. When a phone doesn't turn it, the app goes on the way it is instead of trying forever.
 */
export async function setDirection(lang: Lang): Promise<boolean> {
  const want = lang === 'ar';
  try {
    if (I18nManager.isRTL === want) { await storage.removeItem(TRIED); return false; }
    I18nManager.allowRTL(want);
    I18nManager.forceRTL(want);
    if (await storage.getItem(TRIED) === lang) return false;
    await storage.setItem(TRIED, lang);
    // Without a note that it was tried, the app would start over and over.
    if (await storage.getItem(TRIED) !== lang) return false;
    await reloadAppAsync('Another reading direction');
    return true;
  } catch (e) { console.error('Turning the screen around failed', e); return false; }
}
