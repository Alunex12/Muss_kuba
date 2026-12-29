import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;

/** A page that shows this one can set its own theme on the root element. That wins over the browser's. */
const read = (): 'light' | 'dark' => {
  const set = root.dataset.theme;
  return set === 'dark' || set === 'light' ? set : query.matches ? 'dark' : 'light';
};
const listen = (changed: () => void) => {
  query.addEventListener('change', changed);
  const watch = new MutationObserver(changed);
  watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { query.removeEventListener('change', changed); watch.disconnect(); };
};

export const useSystemScheme = () => useSyncExternalStore(listen, read, () => 'light' as const);

/** A browser zooms by itself. These two are set by the layout checks, to try the phone's text sizes and a tablet. */
const checks = globalThis as { mussKubaText?: number; mussKubaTablet?: boolean };
export const useFontScale = (): number => checks.mussKubaText ?? 1;
export const drawnScale = (scale: number, cap: number): number => Math.min(scale, cap);
export const framed = (): boolean => !checks.mussKubaTablet;
