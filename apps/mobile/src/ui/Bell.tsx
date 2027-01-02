import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cueNow, span } from '@musskuba/core';
import { nudge, onAlarmTapped, ringStatus, setAlarms, startRinging, stopRinging } from '../data/alarm';
import { cueDue, cueId, finished, justFinished, RING_FOR, timerId, dropTimer, timerName } from '../data/session';
import { useApp } from '../data/store';
import { Glyph } from './art';
import { Button, Text } from './kit';
import { makeStyles } from './scheme';
import { space } from './theme';
import { tr } from '../i18n/tr';

/** Ticks a few times a second while there is something to count. The time shown always comes from the end time. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 250);
    const sub = AppState.addEventListener('change', tick);
    return () => { clearInterval(t); sub.remove(); };
  }, [active]);
  return now;
}

/** Rings on every screen, keeps the phone's alarms in step with the timers, and shows a finished timer outside cooking mode. */
export function Bell({ cooking, open }: { cooking: boolean; open: () => void }) {
  const s = useStyles();
  const { top } = useSafeAreaInsets();
  const session = useApp((x) => x.cooking);
  const engine = useApp((x) => x.engine);
  const timers = session?.timers;
  const dish = (session && engine.recipe(session.recipeId)?.title) ?? '';
  const now = useNow(!!timers?.length);
  const rang = useRef(new Set<string>());
  const until = useRef(0);

  // The permission may have been given in the meantime, so this runs again whenever the app comes back.
  useEffect(() => {
    const sync = () => setAlarms(timers ?? [], dish);
    sync();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') sync(); });
    return () => sub.remove();
  }, [timers, dish]);

  const latest = useRef(open);
  latest.current = open;
  useEffect(() => onAlarmTapped((step) => {
    const { cooking: now_, setCooking } = useApp.getState();
    // A notification from a dish that is finished opens the app and nothing else.
    if (!now_ || !now_.timers.some((t) => t.step === step)) return;
    setCooking({ ...now_, step });
    latest.current();
  }), []);

  const due = (timers ?? []).flatMap((t) => { const at = cueDue(t, now); return at === undefined ? [] : [{ t, at }]; });
  useEffect(() => {
    const fresh = due.filter(({ t, at }) => !rang.current.has(cueId(t, at)));
    if (!fresh.length) return;
    fresh.forEach(({ t, at }) => { rang.current.add(cueId(t, at)); AccessibilityInfo.announceForAccessibility(tr(`${cueNow(t.cue!)}. Step ${t.step + 1} of ${dish}.`)); });
    // Only when it is really now. One that passed with the phone locked was a notification.
    if (AppState.currentState === 'active' && !until.current && fresh.some(({ at }) => now - at < 3000)) nudge();
  }, [due]);

  const done = finished(session, now);
  useEffect(() => {
    const fresh = done.filter((t) => !rang.current.has(timerId(t)));
    fresh.forEach((t) => AccessibilityInfo.announceForAccessibility(tr(t.own ? `Time’s up: ${span(t.minutes)}` : `Time’s up for step ${t.step + 1} of ${dish}.`)));
    const ring = AppState.currentState === 'active' && fresh.some((t) => justFinished(t, now));
    fresh.forEach((t) => rang.current.add(timerId(t)));
    const start = () => { until.current = Date.now() + RING_FOR; startRinging(); };
    if (ring) start();
    // It ended while the app was away and no notification could ring, so it rings now.
    else if (fresh.length) ringStatus().then((r) => { if (r !== 'yes' && r !== 'late' && r !== 'muted' && finished(useApp.getState().cooking, Date.now()).some((t) => fresh.includes(t))) start(); });
    else if (until.current && (!done.length || now > until.current)) { until.current = 0; stopRinging(); }
  }, [done, now]);
  useEffect(() => stopRinging, []);

  if (cooking || !session) return null;
  if (!done.length) return due.length ? (
    <View accessibilityLiveRegion="polite" style={[s.bar, { paddingTop: top + space.m }]}>
      <Glyph name={due[0]!.t.cue!.do} size={24} />
      <View style={{ flex: 1, minWidth: 0 }}><Text kind="strong">{cueNow(due[0]!.t.cue!)}</Text><Text kind="small" numberOfLines={1}>{dish}, step {due[0]!.t.step + 1}</Text></View>
      <Button tone="plain" label="Open" onPress={() => { useApp.getState().setCooking({ ...session, step: due[0]!.t.step }); open(); }} />
    </View>
  ) : null;
  return (
    <View accessibilityLiveRegion="assertive" style={[s.bar, { paddingTop: top + space.m }]}>
      <Glyph name="timer" size={24} />
      <View style={{ flex: 1, minWidth: 0 }}><Text kind="strong">Time’s up</Text><Text kind="small" numberOfLines={1}>{done[0]!.own ? `${timerName(done[0]!)}: ${dish}` : `${dish}, step ${done[0]!.step + 1}`}</Text></View>
      <Button tone="plain" label="Dismiss" onPress={() => useApp.getState().setCooking(dropTimer(session, done[0]!))} />
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.band, paddingHorizontal: space.l, paddingBottom: space.m },
}));
