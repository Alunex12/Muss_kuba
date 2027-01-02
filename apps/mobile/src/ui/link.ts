import { Linking, Platform } from 'react-native';

export const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0]!;
/** A real link on the web, where scripts may not open windows. The system browser on a phone. */
export const link = (url: string): object => (Platform.OS === 'web' ? { href: url, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : { onPress: () => Linking.openURL(url).catch(() => {}) });
