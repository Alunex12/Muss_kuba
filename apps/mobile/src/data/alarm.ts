import { Linking, Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { timerId, type Timer } from './session';

/**
 * Rings when a timer ends: as a notification when the phone is locked or another app is open, and with sound and vibration inside the app.
 * The web preview uses alarm.web.ts, which can only ring while the page is open.
 */

/** yes: rings on time. late: may ring a few minutes late. no: notifications are off. ask: nobody has asked yet. preview: only in a browser. */
export type Ring = 'yes' | 'late' | 'no' | 'ask' | 'preview';

const CHANNEL = 'timers';
const BUZZ = [0, 600, 300, 600, 900];

// The app is open and rings by itself, so the notification stays quiet.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }) });

async function channel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Cooking timers', description: 'Rings when a cooking timer ends', importance: Notifications.AndroidImportance.MAX, sound: 'timer.wav', vibrationPattern: BUZZ, enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    // Uses the alarm volume, like the clock app, so a silent ringer doesn't burn dinner.
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
  });
}

export async function ringStatus(): Promise<Ring> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return p.status === 'undetermined' ? 'ask' : 'no';
    if (Platform.OS !== 'android') return 'yes';
    return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'yes' : 'late';
  } catch { return 'no'; }
}

/** The system's own question. When it can't be asked any more, opens the settings of the app. */
export async function allowRinging(): Promise<void> {
  try {
    await channel();
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return;
    if (p.canAskAgain) await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
    else await Linking.openSettings();
  } catch { /* the screen shows what is still off */ }
}

/** Opens "Alarms & reminders". The app looks again when it comes back to the front. */
export const allowOnTime = (): void => { Notifications.requestExactAlarmPermissionsAsync().catch(() => { Linking.openSettings().catch(() => {}); }); };

// One after the other, so cancelling a timer can't overtake scheduling it.
let queue: Promise<unknown> = Promise.resolve();
const inTurn = (job: () => Promise<unknown>) => { queue = queue.then(job).catch(() => {}); };

/** Makes the phone's alarms match the timers. Safe to call as often as needed. */
export function setAlarms(timers: Timer[], dish: string): void {
  inTurn(async () => {
    await channel();
    const want = new Map(timers.map((t) => [timerId(t), t]));
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) if (!want.has(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    for (const n of await Notifications.getPresentedNotificationsAsync()) if (!want.has(n.request.identifier)) await Notifications.dismissNotificationAsync(n.request.identifier);
    for (const [identifier, t] of want) if (t.end > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { title: `Time’s up: step ${t.step + 1}`, body: dish, sound: 'timer.wav', priority: Notifications.AndroidNotificationPriority.MAX, vibrate: BUZZ, data: { step: t.step } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: t.end, channelId: CHANNEL, delivery: 'alarmClock' },
      });
    }
  });
}

/** Tells which step's notification was tapped, also when the tap opened the app. */
export function onAlarmTapped(open: (step: number) => void): () => void {
  const tell = (r: Notifications.NotificationResponse | null) => { const step = r?.notification.request.content.data?.step; if (typeof step === 'number') open(step); };
  try { const first = Notifications.getLastNotificationResponse(); if (first) { tell(first); Notifications.clearLastNotificationResponse(); } } catch { /* nothing was tapped */ }
  const sub = Notifications.addNotificationResponseReceivedListener(tell);
  return () => sub.remove();
}

let player: AudioPlayer | null = null;
export function startRinging(): void {
  if (Platform.OS === 'android') Vibration.vibrate(BUZZ, true); else Vibration.vibrate([0, 1000], true);
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  try {
    player ??= createAudioPlayer(require('../../assets/timer.wav'));
    player.loop = true;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch { /* the vibration still goes */ }
}
export function stopRinging(): void {
  Vibration.cancel();
  try { player?.remove(); } catch { /* already gone */ }
  player = null;
}
