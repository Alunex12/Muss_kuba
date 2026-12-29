/** The parts of an audio player that are needed to ring. */
export interface Sound { loop: boolean; play(): void; pause(): void; seekTo(seconds: number): Promise<unknown> }

/**
 * Keeps one player for the whole life of the app, and stops it by pausing.
 * expo-audio's remove() only forgets a player: on Android it goes on playing, with nothing left to stop it.
 */
export function createRinger(make: () => Sound): { start(): void; stop(): void } {
  let sound: Sound | null = null;
  return {
    start() {
      sound ??= make();
      sound.loop = true;
      sound.seekTo(0).catch(() => {});
      sound.play();
    },
    stop() {
      if (!sound) return;
      sound.loop = false;
      sound.pause();
    },
  };
}
