import { useColorScheme } from 'react-native';

export const useSystemScheme = (): 'light' | 'dark' => (useColorScheme() === 'dark' ? 'dark' : 'light');
