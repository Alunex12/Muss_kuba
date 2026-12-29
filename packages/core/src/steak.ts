import type { Doneness } from './types.ts';

/** How a steak about 2.5 cm thick is cooked. `off` is when to take it out of the pan: resting adds a few degrees. */
export interface Cooked { id: Doneness; name: string; side: number; off: number; end: number; look: string }

/** Temperatures follow Thermapen's steak chart, times per side the usual ones for a 2.5 cm steak. */
export const doneness: Cooked[] = [
  { id: 'rare', name: 'rare', side: 2, off: 49, end: 52, look: 'red and soft in the middle' },
  { id: 'medium-rare', name: 'medium rare', side: 3, off: 53, end: 56, look: 'warm and red-pink in the middle' },
  { id: 'medium', name: 'medium', side: 4, off: 57, end: 60, look: 'pink in the middle' },
  { id: 'medium-well', name: 'medium well', side: 5, off: 63, end: 65, look: 'a hint of pink in the middle' },
  { id: 'well-done', name: 'well done', side: 6, off: 69, end: 71, look: 'brown all the way through' },
];

/** Until someone chooses, the first one that meets the safe minimum: 63 °C, then a 3 minute rest (USDA). */
export const SAFE_STEAK = 63;
export const defaultDoneness: Doneness = 'medium-well';
export const cookedAs = (id?: string): Cooked => doneness.find((d) => d.id === id) ?? doneness.find((d) => d.id === defaultDoneness)!;
export const steakWarning = (d: Cooked): string => (d.off >= SAFE_STEAK ? ''
  : `${d.name[0]!.toUpperCase()}${d.name.slice(1)} stays below ${SAFE_STEAK} °C, the US safe minimum. Choose medium well or more for children, older people, or anyone who is pregnant or has a weak immune system.`);

export const fillSteak = (text: string, d: Cooked): string =>
  text.replace(/<(how|side|off|look)>/g, (_, k: string) => (k === 'how' ? d.name : k === 'side' ? String(d.side) : k === 'off' ? String(d.off) : d.look));
