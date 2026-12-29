import type { Timer } from './session';

/** The browser preview: rings while the page is open, and has no notifications. The phone uses alarm.ts. */
export type Ring = 'yes' | 'muted' | 'late' | 'no' | 'ask' | 'preview';
export const ringStatus = async (): Promise<Ring> => 'preview';
export const allowRinging = async (): Promise<void> => {};
export const allowOnTime = (): void => {};
export const openSoundSettings = (): void => {};
export const testAlarm = async (): Promise<Ring> => { startRinging(); setTimeout(stopRinging, 2200); return 'preview'; };
export const setAlarms = (_timers: Timer[], _dish: string): void => {};
export const onAlarmTapped = (_open: (step: number) => void) => () => {};

let audio: HTMLAudioElement | null = null;
export function startRinging(): void {
  audio ??= new Audio((require('../../assets/timer.wav') as { uri?: string }).uri ?? (require('../../assets/timer.wav') as string));
  audio.loop = true;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}
export const stopRinging = (): void => { audio?.pause(); };
