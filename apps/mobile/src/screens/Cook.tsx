import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { usePreventRemove, type NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cueNow, cueText, formatAmount, meanwhile, spokenReply, spokenStep, type ResolvedStep, type Use } from '@musskuba/core';
import { allowOnTime, allowRinging, openSoundSettings, ringStatus, type Ring } from '../data/alarm';
import { askHelper } from '../data/ask';
import { clock, cueDue, cueNext, dropTimer, RING_FOR, running as runningIn, timerId, timerName, withoutTimer, withTimer, type Session } from '../data/session';
import { useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph } from '../ui/art';
import { Ask } from '../ui/Ask';
import { useNow } from '../ui/Bell';
import { allowMicrophone, HandsFreeBar, useHandsFree } from '../ui/HandsFree';
import { Button, IconButton, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { useFontScale } from '../ui/system';
import { Credit, useTranslation } from '../ui/Translate';
import { font, page, space } from '../ui/theme';
import { own, tr } from '../i18n/tr';

/** Steps shorter than this leave room to show what comes next. */
const SHORT = 170;

export function Cook(props: NativeStackScreenProps<Stack, 'Cook'>) {
  const color = useColor();
  const session = useApp((x) => x.cooking);
  const engine = useApp((x) => x.engine);
  // Empty for the moment between finishing and leaving.
  return session && engine.recipe(session.recipeId) ? <Cooking {...props} session={session} /> : <View style={{ flex: 1, backgroundColor: color.header }} />;
}

/** "250 g", "half of 1 tsp", "the rest", or nothing when the step only names it. */
const howMuch = (u: Use) => (u.known && u.qty ? `${u.share && u.share !== 'the rest' ? `${u.share} of ` : ''}${formatAmount(u)}` : u.share ?? '');

function Cooking({ navigation, session }: NativeStackScreenProps<Stack, 'Cook'> & { session: Session }) {
  const color = useColor();
  const s = useStyles();
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const insets = useSafeAreaInsets();
  const { engine, pantry, prefs, setCooking } = useApp();
  const { recipeId, servings, overrides, timers, ticked } = session;
  const recipe = engine.recipe(recipeId)!;
  const dish = useMemo(() => engine.resolve(recipe, pantry, prefs, { servings, overrides }), [engine, recipe, pantry, prefs, servings, overrides]);
  const steps = useMemo(() => engine.steps(dish, prefs.steak), [engine, dish, prefs.steak]);
  const reading = useTranslation(recipe, dish, steps);
  const { say, lang } = reading;
  const at = Math.min(session.step, steps.length - 1);
  const step: ResolvedStep = steps[at]!;
  const last = at === steps.length - 1;
  const part = steps.slice(0, at + 1).findLast((x) => x.part)?.part;
  // The voice is English, so that is the only translation it can read.
  const aloud = spokenStep(lang === 'en' ? { ...step, text: say(step.text), notes: step.notes.map(say), ...(step.tasks ? { tasks: step.tasks.map(say) } : {}) } : step, at, steps.length);

  const now = useNow(timers.length > 0);
  const counting = runningIn(session, now).length > 0;
  const mine = timers.find((t) => !t.own && t.step === at);
  const others = timers.filter((t) => t !== mine);
  // Only while something cooks by itself on this very step.
  const ahead = timers.some((t) => t.step === at && t.end > now) ? meanwhile(steps, at) : null;
  const go = (n: number) => setCooking({ ...session, step: n });

  // Leaving with a timer running asks first, for the X, Android's back button and "Finish" alike.
  const [leaving, setLeaving] = useState<NavigationAction | null>(null);
  const [left, setLeft] = useState(false);
  usePreventRemove(counting && !left, ({ data }) => setLeaving(data.action));
  useEffect(() => { if (left && leaving) navigation.dispatch(leaving); }, [left, leaving, navigation]);
  const stay = useCallback(() => setLeaving(null), []);
  const finish = () => navigation.popToTop();
  // Reaching the end clears the saved place. Leaving earlier keeps it for "Resume cooking".
  useEffect(() => navigation.addListener('beforeRemove', (e) => {
    if (e.defaultPrevented) return;
    const { cooking, setCooking: save } = useApp.getState();
    if (cooking && !runningIn(cooking, Date.now()).length) save(e.data.action.type === 'POP_TO_TOP' ? null : { ...cooking, timers: [] });
  }), [navigation]);

  const { state: voice, control } = useHandsFree({
    text: aloud,
    ringing: timers.some((t) => t.end <= now && now - t.end < RING_FOR),
    act: (c, tell) => {
      if (typeof c === 'object') { const reply = askHelper(c.ask, { recipeId, step: at, servings }, 'heard'); if (reply) { Haptics.selectionAsync().catch(() => {}); tell(spokenReply(reply)); } return; }
      Haptics.selectionAsync().catch(() => {});
      if (c === 'next') { if (last) tell('That was the last step. Enjoy your meal.'); else go(at + 1); } else if (at === 0) tell('This is the first step.'); else go(at - 1);
    },
  });
  const [askMic, setAskMic] = useState(false);

  // A screen reader hears the new step. The first one is read when the screen opens.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!voice.on) AccessibilityInfo.announceForAccessibility(tr(`Step ${at + 1} of ${steps.length}. ${say(step.text)}`));
  }, [at]);

  const [ring, setRing] = useState<Ring | null>(null);
  const [explain, setExplain] = useState(false);
  const look = useCallback(() => { ringStatus().then(setRing); }, []);
  useEffect(() => {
    look();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => sub.remove();
  }, [look]);
  const allow = () => { setExplain(false); allowRinging().then(() => { look(); const { cooking } = useApp.getState(); if (cooking) setCooking({ ...cooking, timers: [...cooking.timers] }); }); };
  const start = () => {
    Haptics.selectionAsync().catch(() => {});
    setCooking(withTimer(session, at, step.minutes!, Date.now(), prefs.reminders === false ? undefined : step.cue));
    if (ring === 'ask') setExplain(true);
  };
  const cancel = (i: number) => setCooking(withoutTimer(session, i));
  // With very large text, the advice scrolls with the step so the buttons don't cover it.
  const scale = useFontScale();
  const large = scale > 1.5;
  // The dish's name needs the room more than the word "Step" does.
  const tight = useWindowDimensions().width / Math.min(scale, 1.3) < 350;
  const advice = (
    <>
        {counting && ring === 'preview' && <Text kind="small" tint={color.muted}>In this preview, timers ring only while the page is open.</Text>}
        {counting && (ring === 'no' || ring === 'ask' || ring === 'late' || ring === 'muted') && (
          <View style={s.warn}>
            <Text kind="small" style={{ flex: 1 }}>{ring === 'late' ? 'Android may ring this late when the phone is locked.' : ring === 'muted' ? 'Android has the timer sound switched off, so this only shows a message when the phone is locked.' : 'Notifications are off, so this won’t ring when the phone is locked.'}</Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={ring === 'late' ? allowOnTime : ring === 'muted' ? openSoundSettings : allow} style={{ minHeight: 48, justifyContent: 'center' }}><Text kind="small" tint={color.accent} style={{ fontFamily: font.bold, textDecorationLine: 'underline' }}>{ring === 'late' ? 'Ring on time' : ring === 'muted' ? 'Sound settings' : 'Turn on'}</Text></Pressable>
          </View>
        )}
    </>
  );
  const tick = (i: number) => { Haptics.selectionAsync().catch(() => {}); setCooking({ ...session, ticked: ticked.includes(i) ? ticked.filter((x) => x !== i) : [...ticked, i] }); };

  return (
    <View style={{ flex: 1, backgroundColor: color.header, paddingTop: insets.top }}>
      <View style={s.top}>
        <IconButton icon="close" label="Stop cooking" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="strong" tint={color.onHeader} numberOfLines={2} maxFontSizeMultiplier={1.3} accessibilityRole="header" style={{ flex: 1 }} raw={!!lang}>{reading.title}</Text>
        <IconButton icon="speak" label={voice.on ? 'Stop reading aloud' : 'Hands-free: read aloud'} tint={voice.on ? color.header : color.onHeader} style={voice.on ? { backgroundColor: color.onHeader } : undefined} onPress={() => (voice.on ? control.turnOff() : control.turnOn(aloud))} />
        <IconButton icon="chat" label="Ask about this step" tint={color.onHeader} onPress={() => navigation.navigate('Chat', { recipeId, step: at, servings })} />
        <Text tint={color.onHeader} maxFontSizeMultiplier={1.3} accessibilityLabel={tr(`Step ${at + 1} of ${steps.length}`)} style={{ paddingEnd: space.m }}>{tight ? `${at + 1}/${steps.length}` : `Step ${at + 1} of ${steps.length}`}</Text>
      </View>
      <View style={s.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: at + 1 }}>
        {steps.map((_, i) => <View key={i} style={[s.seg, i <= at && { backgroundColor: color.onHeader }]} />)}
      </View>

      <ScrollView key={at} style={s.page} contentContainerStyle={{ ...page, padding: space.l, paddingTop: space.xl, gap: space.l }}>
        {part && <Text kind="strong" tint={color.accent} raw={!!lang} style={{ marginBottom: -space.m }}>{lang ? reading.line(say(part)) : part}</Text>}
        {step.tasks ? (
          <View style={{ gap: space.xs }}>
            <Text kind="heading">Get ready</Text>
            {step.tasks.map((task, i) => {
              const done = ticked.includes(i);
              return (
                <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={say(task)} onPress={() => tick(i)} style={({ pressed }) => [s.task, pressed && { opacity: 0.7 }]}>
                  <View style={[s.box, done && { backgroundColor: color.button, borderColor: color.button }]}>{done && <Glyph name="check" size={18} tint={color.onButton} />}</View>
                  <Text tint={done ? color.muted : color.ink} maxFontSizeMultiplier={1.6} raw style={[s.job, done && { textDecorationLine: 'line-through' }]}>{own(say(task))}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : <Text raw accessibilityRole="header" maxFontSizeMultiplier={1.5} style={s.text}>{own(say(step.text))}</Text>}
        {step.cue && <View style={s.cue}><Glyph name={step.cue.do} size={24} tint={color.accent} /><Text kind="strong" style={{ flex: 1 }}>{cueText(step.cue)}</Text></View>}
        {step.notes.map((n) => <View key={n} style={s.note}><Glyph name="swap" size={20} /><Text raw style={{ flex: 1 }}>{own(say(n))}</Text></View>)}
        {step.water && <Text kind="strong">{`${step.water.map((w) => formatAmount(w)).join(' and ')} water`}</Text>}
        {step.uses.length > 0 && (
          <View style={{ gap: space.s }}>
            <Text kind="strong" accessibilityRole="header">For this step</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
              {step.uses.map((a) => (
                <View key={a.id} style={s.use}>
                  <View style={s.dish}><Food id={a.id} size={38} /></View>
                  <Text kind="small" raw={!!lang} style={{ textAlign: 'center' }}>{howMuch(a) !== '' && <Text kind="small" raw={!!lang} style={{ fontFamily: font.bold }}>{reading.line(howMuch(a))}{'\n'}</Text>}{reading.line(reading.name(a))}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
        {ahead && (
          <View style={s.ahead}>
            <Text kind="strong" accessibilityRole="header">While you wait</Text>
            <Text>{ahead.start ? `You can start step ${ahead.step + 1} now.` : `Have ready for step ${ahead.step + 1}:`}</Text>
            {ahead.uses.map((u) => <Text key={u.id} raw={!!lang}>{`• ${howMuch(u) ? `${reading.line(howMuch(u))} ` : ''}${reading.line(reading.name(u))}`}</Text>)}
          </View>
        )}
        {!last && step.text.length <= SHORT && <Text tint={color.muted}>Next: {say(steps[at + 1]!.text)}</Text>}
        {lang && <Credit />}
        {voice.on && large && <HandsFreeBar state={voice} control={control} onExplain={() => setAskMic(true)} />}
        {large && advice}
      </ScrollView>

      {voice.on && !large && <HandsFreeBar state={voice} control={control} onExplain={() => setAskMic(true)} />}
      {others.map((t) => (
        // Two buttons side by side: a screen reader can't reach one inside another.
        <View key={timerId(t)} style={[s.other, (t.end <= now || cueDue(t, now) !== undefined) && { backgroundColor: color.band }]}>
          <Pressable accessibilityRole="button" onPress={() => go(t.step)} style={s.otherName}><Glyph name="timer" size={20} /><Text style={{ fontFamily: font.medium, flex: 1 }}>{timerName(t)}: {t.end <= now ? 'time’s up' : cueDue(t, now) !== undefined ? cueNow(t.cue!).toLowerCase() : clock(t.end - now)}</Text></Pressable>
          {(t.own || t.end <= now) && <Button tone="plain" label={t.end <= now ? 'Dismiss' : 'Cancel'} onPress={() => setCooking(dropTimer(session, t))} />}
        </View>
      ))}
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}><View style={{ ...page, gap: space.s }}>
        {step.minutes !== undefined && (!mine
          ? <Button tone="plain" icon="timer" label={`Start ${step.minutes} min timer`} onPress={start} />
          : (
            <View style={[s.timer, (mine.end <= now || cueDue(mine, now) !== undefined) && { backgroundColor: color.band }]}>
              <View style={{ flexShrink: 1 }}>
                <Text accessibilityRole="timer" maxFontSizeMultiplier={1.3} style={s.clock}>{mine.end <= now ? 'Time’s up' : clock(mine.end - now)}</Text>
                {mine.cue && mine.end > now && (cueDue(mine, now) !== undefined ? <Text kind="strong">{cueNow(mine.cue)}</Text>
                  : cueNext(mine, now) !== undefined && <Text kind="small">{mine.cue.do === 'stir' ? 'Stir' : 'Turn over'} in {clock(cueNext(mine, now)! - now)}</Text>)}
              </View>
              <Button tone="plain" label={mine.end <= now ? 'Dismiss' : 'Cancel'} onPress={() => cancel(at)} />
            </View>
          ))}
        {!large && advice}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
          {large ? <IconButton icon="back" label="Back" tint={color.accent} disabled={at === 0} onPress={() => go(at - 1)} style={{ borderWidth: 2, borderColor: color.accent, alignSelf: 'center' }} />
            : <Button tone="plain" label="Back" disabled={at === 0} onPress={() => go(at - 1)} />}
          <Button style={{ flexGrow: 1 }} label={last ? 'Finish' : 'Next step'} onPress={() => (last ? finish() : go(at + 1))} />
        </View>
      </View></View>

      {leaving && !left && (
        <Ask title="Stop cooking?" yes="Stop" no="Keep cooking" onNo={stay} onYes={() => { setCooking({ ...session, timers: [] }); setLeft(true); }}>
          {runningIn(session, now).length > 1 ? 'Your timers are still running and will be cancelled.' : 'A timer is still running and will be cancelled.'}
        </Ask>
      )}
      {askMic && !leaving && (
        <Ask title="Use your voice?" yes="Not now" no="Allow the microphone" onNo={() => { setAskMic(false); allowMicrophone(control); }} onYes={() => setAskMic(false)}>
          Muss Kuba listens for “next”, “repeat” and “back”, for timers and for “I have no cream”, only on this screen. What it hears stays on this phone and isn’t saved. Listening uses more battery.
        </Ask>
      )}
      {explain && !leaving && (
        <Ask title="Let timers ring when the phone is locked?" yes="Not now" no="Allow notifications" onNo={allow} onYes={() => setExplain(false)}>
          Muss Kuba only notifies you when a cooking timer ends.
        </Ask>
      )}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.s, paddingTop: space.s },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: space.l, paddingVertical: space.m },
  seg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#5470C8' },
  page: { flex: 1, backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  text: { fontFamily: font.medium, fontSize: 27, lineHeight: 36 },
  ahead: { gap: 4, backgroundColor: color.tint, borderRadius: 16, padding: space.m },
  note: { flexDirection: 'row', gap: space.m, backgroundColor: color.panel, borderRadius: 16, padding: space.m },
  cue: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  use: { minWidth: 84, maxWidth: 150, alignItems: 'center', gap: 4 },
  dish: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  timer: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.panel, borderRadius: 24, padding: space.m, paddingStart: space.l },
  clock: { fontFamily: font.heavy, fontSize: 34, lineHeight: 40, fontVariant: ['tabular-nums'] },
  other: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 52, paddingHorizontal: space.l, backgroundColor: color.tint },
  otherName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, alignSelf: 'stretch', minHeight: 48 },
  task: { flexDirection: 'row', gap: space.m, minHeight: 52, paddingVertical: 8, alignItems: 'flex-start' },
  box: { width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  job: { flex: 1, fontFamily: font.medium, fontSize: 21, lineHeight: 30 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.tint, borderRadius: 14, paddingHorizontal: space.m },
  foot: { gap: space.s, paddingHorizontal: space.l, paddingTop: space.m, backgroundColor: color.surface },
}));
