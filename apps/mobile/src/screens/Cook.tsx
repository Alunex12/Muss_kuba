import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatAmount } from '@musskuba/core';
import { amountName, useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph } from '../ui/art';
import { Button, IconButton, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { font, space } from '../ui/theme';

const clock = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** End times by step index, so timers keep running while you read ahead and survive a paused screen. */
type Timers = Record<number, number>;

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function Cook({ route, navigation }: NativeStackScreenProps<Stack, 'Cook'>) {
  const color = useColor();
  const s = useStyles();
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const insets = useSafeAreaInsets();
  const { id, servings, overrides } = route.params;
  const { engine, pantry, prefs } = useApp();
  const recipe = engine.recipe(id)!;
  const steps = useMemo(() => engine.steps(engine.resolve(recipe, pantry, prefs, { servings, overrides })), [engine, recipe, pantry, prefs, servings, overrides]);

  const [at, setAt] = useState(0);
  const [timers, setTimers] = useState<Timers>({});
  const running = Object.keys(timers).length > 0;
  const now = Math.max(useNow(running), 0);
  const rang = useRef(new Set<number>());

  useEffect(() => {
    for (const [i, end] of Object.entries(timers)) if (end <= now && !rang.current.has(Number(i))) {
      rang.current.add(Number(i));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [now, timers]);

  const step = steps[at]!;
  const last = at === steps.length - 1;
  const end = timers[at];
  const start = () => { rang.current.delete(at); setTimers((t) => ({ ...t, [at]: Date.now() + step.minutes! * 60_000 })); };
  const cancel = (i: number) => setTimers(({ [i]: _, ...rest }) => rest);
  const others = Object.entries(timers).filter(([i]) => Number(i) !== at);

  return (
    <View style={{ flex: 1, backgroundColor: color.header, paddingTop: insets.top }}>
      <View style={s.top}>
        <IconButton icon="close" label="Stop cooking" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="strong" tint={color.onHeader} numberOfLines={1} style={{ flex: 1 }}>{recipe.title}</Text>
        <IconButton icon="chat" label="Ask about this step" tint={color.onHeader} onPress={() => navigation.navigate('Chat', { recipeId: id, step: at, servings })} />
        <Text tint={color.onHeader} style={{ paddingRight: space.m }}>Step {at + 1} of {steps.length}</Text>
      </View>
      <View style={s.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: at + 1 }}>
        {steps.map((_, i) => <View key={i} style={[s.seg, i <= at && { backgroundColor: color.butter }]} />)}
      </View>

      <ScrollView key={at} style={s.page} contentContainerStyle={{ padding: space.l, paddingTop: space.xl, gap: space.l }}>
        <Text accessibilityLiveRegion="polite" style={s.text}>{step.text}</Text>
        {step.notes.map((n) => <View key={n} style={s.note}><Glyph name="swap" size={20} /><Text style={{ flex: 1 }}>{n}</Text></View>)}
        {step.uses.length > 0 && (
          <View style={{ gap: space.s }}>
            <Text kind="strong">For this step</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
              {step.uses.map((a, i) => (
                <View key={i} style={s.use}>
                  <View style={s.dish}><Food id={a.id} size={38} /></View>
                  <Text kind="small" style={{ textAlign: 'center' }}><Text kind="small" style={{ fontFamily: font.bold }}>{formatAmount(a)}</Text>{'\n'}{amountName(engine, a)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
        {step.minutes !== undefined && (end === undefined
          ? <Button tone="plain" icon="timer" label={`Start ${step.minutes} min timer`} onPress={start} />
          : (
            <View style={[s.timer, end <= now && { backgroundColor: color.band }]}>
              <Text accessibilityRole="timer" style={s.clock}>{end <= now ? 'Time’s up' : clock(end - now)}</Text>
              <Button tone="plain" label={end <= now ? 'Dismiss' : 'Cancel'} onPress={() => cancel(at)} />
            </View>
          ))}
      </ScrollView>

      {others.map(([i, e]) => (
        <Pressable key={i} accessibilityRole="button" onPress={() => setAt(Number(i))} style={[s.other, e <= now && { backgroundColor: color.band }]}>
          <Glyph name="timer" size={20} /><Text style={{ fontFamily: font.medium }}>Step {Number(i) + 1}: {e <= now ? 'time’s up' : clock(e - now)}</Text>
        </Pressable>
      ))}
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        <Button tone="plain" label="Back" disabled={at === 0} onPress={() => setAt(at - 1)} />
        <Button style={{ flex: 1 }} label={last ? 'Finish' : 'Next step'} onPress={() => (last ? navigation.popToTop() : setAt(at + 1))} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.s, paddingTop: space.s },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: space.l, paddingVertical: space.m },
  seg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#5470C8' },
  page: { flex: 1, backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  text: { fontFamily: font.medium, fontSize: 27, lineHeight: 36 },
  note: { flexDirection: 'row', gap: space.m, backgroundColor: color.band, borderRadius: 16, padding: space.m },
  use: { width: 84, alignItems: 'center', gap: 4 },
  dish: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.panel, borderRadius: 24, padding: space.m, paddingLeft: space.l },
  clock: { fontFamily: font.heavy, fontSize: 34, lineHeight: 40, fontVariant: ['tabular-nums'] },
  other: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44, paddingHorizontal: space.l, backgroundColor: color.tint },
  foot: { flexDirection: 'row', gap: space.m, paddingHorizontal: space.l, paddingTop: space.m, backgroundColor: color.surface },
}));
