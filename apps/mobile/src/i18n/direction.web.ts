import type { Lang } from './tr';

export const phoneLanguage = (): string => navigator.language || 'en';
export async function setDirection(lang: Lang): Promise<boolean> {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  return false;
}
