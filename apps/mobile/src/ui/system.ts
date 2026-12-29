import { useColorScheme, useWindowDimensions } from 'react-native';

export const useSystemScheme = (): 'light' | 'dark' => (useColorScheme() === 'dark' ? 'dark' : 'light');

/** How large the person has set text on their phone. 1 is normal, 2 is twice as large. */
export const useFontScale = (): number => useWindowDimensions().fontScale;
/** The phone enlarges text by itself. */
export const drawnScale = (_scale: number, _cap: number): number => 1;
/** Whether the app is drawn inside a phone frame. Only on a wide web page. */
export const framed = (): boolean => false;
