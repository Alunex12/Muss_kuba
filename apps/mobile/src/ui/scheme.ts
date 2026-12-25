import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useApp } from '../data/store';
import { useSystemScheme } from './system';
import { palettes, type Palette } from './theme';

export type ThemeChoice = 'system' | 'light' | 'dark';

export function useScheme(): 'light' | 'dark' {
  const choice = useApp((x) => x.theme);
  const system = useSystemScheme();
  return choice === 'system' ? system : choice;
}

export const useColor = (): Palette => palettes[useScheme()];

type Named<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Like StyleSheet.create, but for both themes. Each sheet is built once, the first time it is needed. */
export function makeStyles<T extends Named<T>>(make: (color: Palette) => T & Named<T>): () => T {
  const built: Partial<Record<'light' | 'dark', T>> = {};
  return () => {
    const scheme = useScheme();
    return (built[scheme] ??= StyleSheet.create(make(palettes[scheme])) as T);
  };
}
