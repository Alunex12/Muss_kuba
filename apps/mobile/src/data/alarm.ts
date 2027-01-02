import { Linking, Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import app from '../../app.json';
import { createRinger } from './ringer';
import { cueNow, span } from '@musskuba/core';
import { tr } from '../i18n/tr';
import { onCountdownTapped, setCountdowns } from './countdown';
import { cueId, cueTimes, timerId, type Timer } from './session';

/**
 * Rings when a timer ends: as a notification when the phone is locked or another app is open, and with sound and vibration inside the app.
 * The web preview uses alarm.web.ts, which can only ring while the page is open.
 */

/** yes: rings on time. muted: Android shows it without sound. late: may ring a few minutes late. no: notifications are off. ask: nobody has asked yet. preview: only in a browser. */
export type Ring = 'yes' | 'muted' | 'late' | 'no' | 'ask' | 'preview';

const CHANNEL = 'timers';
const NUDGES = 'nudges';
const TEST = 'timer-test';
const BUZZ = [0, 600, 300, 600, 900];
const TAP = [0, 200, 150, 200];

// The app is open and rings by itself, so the notification stays quiet.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }) });

async function channel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: tr('Cooking timers'), description: tr('Rings when a cooking timer ends'), importance: Notifications.AndroidImportance.MAX, sound: 'timer.wav', vibrationPattern: BUZZ, enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    // Uses the alarm volume, like the clock app, so a silent ringer doesn't burn dinner.
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
  });
}

/** Two soft notes instead of the alarm. Its own channel, so it can be silenced on its own. */
const nudgeChannel = async () => { if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(NUDGES, {
  name: tr('Turn and stir reminders'), description: tr('Tells you when to stir or turn during a timer'), importance: Notifications.AndroidImportance.HIGH, sound: 'nudge.wav', vibrationPattern: TAP, enableVibrate: true, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
}); };

export async function ringStatus(): Promise<Ring> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return p.status === 'undetermined' ? 'ask' : 'no';
    if (Platform.OS !== 'android') return 'yes';
    // Some brands switch the sound of a new app's notifications off. Android keeps that choice, so the app can only point to it.
    await channel();
    const real = await Notifications.getNotificationChannelAsync(CHANNEL);
    if (real && (real.sound === null || real.importance < Notifications.AndroidImportance.DEFAULT)) return 'muted';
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

/** Android's own page for the timer sound. */
export function openSoundSettings(): void {
  const extras = [{ key: 'android.provider.extra.APP_PACKAGE', value: app.expo.android.package }, { key: 'android.provider.extra.CHANNEL_ID', value: CHANNEL }];
  (Platform.OS === 'android' ? Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', extras) : Linking.openSettings()).catch(() => { Linking.openSettings().catch(() => {}); });
}

/** Rings once in ten seconds, to lock the phone and listen. */
export async function testAlarm(): Promise<Ring> {
  await allowRinging();
  const ring = await ringStatus();
  if (ring !== 'no' && ring !== 'ask') await Notifications.scheduleNotificationAsync({
    identifier: TEST, content: { title: tr('This is how a timer sounds'), body: tr('Too quiet? Turn up the alarm volume.'), sound: 'timer.wav', priority: Notifications.AndroidNotificationPriority.MAX, vibrate: BUZZ },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: Date.now() + 10_000, channelId: CHANNEL, delivery: 'alarmClock' },
  });
  return ring;
}

// One after the other, so cancelling a timer can't overtake scheduling it.
let queue: Promise<unknown> = Promise.resolve();
const inTurn = (job: () => Promise<unknown>) => { queue = queue.then(job).catch(() => {}); };

/** How expo-notifications names notifications it didn't make, such as the countdown. Clearing those isn't its job. */
const NOT_OURS = 'expo-notifications://';

/** Makes the phone's alarms match the timers. Safe to call as often as needed. */
export function setAlarms(timers: Timer[], dish: string): void {
  setCountdowns(timers, dish);
  inTurn(async () => {
    await channel();
    const cues = timers.flatMap((t) => cueTimes(t).filter((at) => at > Date.now()).map((at) => ({ id: cueId(t, at), at, t })));
    if (cues.length) await nudgeChannel();
    const want = new Map(timers.map((t) => [timerId(t), t]));
    const soon = new Set(cues.map((c) => c.id));
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) if (!want.has(n.identifier) && !soon.has(n.identifier) && n.identifier !== TEST) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    for (const n of await Notifications.getPresentedNotificationsAsync()) if (!want.has(n.request.identifier) && !n.request.identifier.startsWith(NOT_OURS)) await Notifications.dismissNotificationAsync(n.request.identifier);
    for (const [identifier, t] of want) if (t.end > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { title: tr(t.own ? `Time’s up: ${span(t.minutes)}` : `Time’s up: step ${t.step + 1}`), body: tr(dish), sound: 'timer.wav', priority: Notifications.AndroidNotificationPriority.MAX, vibrate: BUZZ, data: { step: t.step } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: t.end, channelId: CHANNEL, delivery: 'alarmClock' },
      });
    }
    for (const { id, at, t } of cues) await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: tr(cueNow(t.cue!)), body: tr(`${dish}, step ${t.step + 1}`), sound: 'nudge.wav', vibrate: TAP, data: { step: t.step } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: NUDGES, delivery: 'alarmClock' },
    });
  });
}

/** Tells which step's notification was tapped, also when the tap opened the app. */
export function onAlarmTapped(open: (step: number) => void): () => void {
  const tell = (r: Notifications.NotificationResponse | null) => { const step = r?.notification.request.content.data?.step; if (typeof step === 'number') open(step); };
  try { const first = Notifications.getLastNotificationResponse(); if (first) { tell(first); Notifications.clearLastNotificationResponse(); } } catch { /* nothing was tapped */ }
  const sub = Notifications.addNotificationResponseReceivedListener(tell);
  const stop = onCountdownTapped(open);
  return () => { sub.remove(); stop(); };
}

const ringer = createRinger(() => createAudioPlayer(require('../../assets/timer.wav')));
export function startRinging(): void {
  if (Platform.OS === 'android') Vibration.vibrate(BUZZ, true); else Vibration.vibrate([0, 1000], true);
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  try { ringer.start(); } catch (e) { console.error('The timer sound failed', e); }
}
export function stopRinging(): void {
  Vibration.cancel();
  try { ringer.stop(); } catch (e) { console.error('The timer sound didn’t stop', e); }
}

let soft: AudioPlayer | null = null;
/** A short sound for "stir now". It plays once and doesn't wait for an answer. */
export function nudge(): void {
  Vibration.vibrate(Platform.OS === 'android' ? TAP : [0, 200]);
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  try { soft ??= createAudioPlayer(require('../../assets/nudge.wav')); soft.seekTo(0).catch(() => {}); soft.play(); } catch (e) { console.error('The reminder sound failed', e); }
}
