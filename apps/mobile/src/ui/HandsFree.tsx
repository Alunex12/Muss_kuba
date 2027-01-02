import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { Command } from '@musskuba/core';
import { createHandsFree, type HandsFree as Control, type HandsFreeState } from '../data/handsfree';
import { askForMicrophone, downloadEnglish, earStatus, phone, type EarStatus } from '../data/voice';
import { Glyph } from './art';
import { Button, Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { space } from './theme';

/** Off when cooking starts, and off again when it ends: the microphone is never on by surprise. */
export function useHandsFree({ text, ringing, act }: { text: string; ringing: boolean; act: (c: Command, tell: (words: string) => void) => void }) {
  const [state, setState] = useState<HandsFreeState>({ on: false, reading: false, listen: false, hearing: false, problem: null });
  const control = useRef<Control | null>(null);
  const latest = useRef(act);
  latest.current = act;
  if (!control.current) control.current = createHandsFree(phone, setState, (c) => { const h = control.current!; if (c === 'repeat') h.repeat(); else latest.current(c, h.tell); });
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', (x) => setActive(x === 'active')); return () => sub.remove(); }, []);
  useEffect(() => control.current!.quiet(ringing || !focused || !active), [ringing, focused, active]);
  useEffect(() => control.current!.show(text), [text]);
  useEffect(() => () => control.current!.turnOff(), []);
  return { state, control: control.current };
}

/** What it is doing, with the one button that matters now. */
export function HandsFreeBar({ state, control, onExplain }: { state: HandsFreeState; control: Control; onExplain: () => void }) {
  const color = useColor();
  const s = useStyles();
  const [ears, setEars] = useState<EarStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const look = useCallback(() => { earStatus().then(setEars); }, []);
  useEffect(() => { look(); const sub = AppState.addEventListener('change', (x) => { if (x === 'active') look(); }); return () => sub.remove(); }, [look, state.problem, state.listen]);
  const [words, button, press]: [string, string, () => void] =
    state.listen ? [state.hearing ? 'Listening. Say “next”, “repeat”, “back” or “set a timer for 5 minutes”.' : state.reading ? 'Reading. Then it listens.' : 'Waiting', 'Mute', () => control.listen(false)]
    : state.problem === 'failed' ? ['Listening stopped working.', 'Try again', () => control.listen(true)]
    : ears === 'ready' ? ['Reading aloud', 'Voice commands', () => control.listen(true)]
    : ears === 'ask' ? ['Reading aloud', 'Voice commands', onExplain]
    : ears === 'denied' ? ['The microphone is off for Muss Kuba.', 'Settings', () => { Linking.openSettings().catch(() => {}); }]
    : ears === 'model' ? [loading ? 'Android is downloading English. This can take a few minutes.' : 'Voice commands need English on this phone, once.', loading ? 'Check again' : 'Download', () => { if (loading) look(); else { setLoading(true); downloadEnglish().then(look); } }]
    : [Platform.OS === 'web' ? 'Reading aloud. Voice commands work in the Android app.' : 'Reading aloud. This phone can’t recognise speech offline.', 'Repeat', control.repeat];
  return (
    <View style={s.bar}>
      <Glyph name={state.hearing ? 'mic' : 'speak'} size={22} tint={color.accent} />
      <Text kind="small" accessibilityLiveRegion={state.listen ? 'none' : 'polite'} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>{words}</Text>
      <Button tone="plain" label={button} onPress={press} />
    </View>
  );
}

export async function allowMicrophone(control: Control): Promise<void> {
  const ears = await askForMicrophone();
  // Anything else is shown by the bar, which looks again.
  control.listen(ears === 'ready', ears === 'denied' || ears === 'ask' ? 'microphone' : ears === 'model' ? 'language' : null);
}

const useStyles = makeStyles((color) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 56, paddingHorizontal: space.l, paddingVertical: 4, backgroundColor: color.tint },
}));
