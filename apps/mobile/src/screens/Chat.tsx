import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { starters, type Reply, type SwapChoice } from '@musskuba/core';
import { askHelper } from '../data/ask';
import { swappedIn } from '../data/session';
import { useApp, type Said } from '../data/store';
import type { Stack } from '../nav';
import { Glyph } from '../ui/art';
import { Button, Chip, IconButton, Text, Input } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { font, page, space } from '../ui/theme';
import { inWords } from '../i18n/helper';
import { own, tr } from '../i18n/tr';

/** The offline helper. Its answers come from packages/core/src/assistant.ts. */
export function Chat({ route, navigation }: NativeStackScreenProps<Stack, 'Chat'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, chat, pantry, cooking, translations } = useApp();
  const { recipeId, step, servings } = route.params ?? {};
  const here = recipeId ? engine.recipe(recipeId) : undefined;
  const [text, setText] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  const say = (question: string, offered = false) => {
    const q = question.trim();
    if (!q) return;
    askHelper(q, { recipeId, step, servings }, offered ? 'offered' : undefined);
    setText('');
  };
  const swap = (said: Extract<Said, { from: 'helper' }>, c: SwapChoice) => {
    const { cooking: now, setCooking } = useApp.getState();
    const next = swappedIn(now, c);
    if (!next) return;
    setCooking(next);
    useApp.setState({ chat: useApp.getState().chat.map((x) => (x === said ? { ...said, used: c.sub } : x)) });
  };
  // A step that was translated on this phone is read out in that language too.
  const words = (said: Extract<Said, { from: 'helper' }>) => inWords(said.text, (t) => { const saved = translations[said.about.recipeId ?? '']; return saved?.on ? saved.texts[saved.to]?.[t] : undefined; });
  const act = (said: Extract<Said, { from: 'helper' }>, a: NonNullable<Reply['act']>) => {
    if (a.kind === 'cook') { navigation.navigate('Recipe', { id: a.recipeId }); return; }
    if (a.kind === 'open') {
      if (a.screen === 'Add') navigation.navigate('Add');
      else if (a.screen === 'Ingredient') navigation.navigate('Ingredient');
      else if (a.screen === 'Shopping') navigation.navigate('Shopping');
      else if (a.screen === 'Soon') navigation.navigate('Soon');
      else navigation.navigate('Home', { screen: a.screen });
      return;
    }
    const { pantry: home, setPantry, addToPantry } = useApp.getState();
    if (a.add) addToPantry(a.add);
    if (a.remove) setPantry(home.filter((id) => !a.remove!.includes(id)));
    useApp.setState({ chat: useApp.getState().chat.map((x) => (x === said ? { ...said, done: true } : x)) });
  };
  const last = chat.at(-1);
  const asks = last?.from === 'helper' && last.ask ? last.ask : chat.length ? [] : here && cooking?.recipeId === here.id ? [cooking.timers.length ? 'How long is left?' : 'Set a timer for 10 minutes', 'What can I do meanwhile?', 'What am I missing?', 'Show me the steps'] : here ? ['What am I missing?', 'Show me the steps', 'For 4 people'] : starters;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.surface }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34 }}>Kitchen helper</Text>
          <Text kind="small" tint={color.onHeader} numberOfLines={2}>{here ? `About ${here.title}` : 'Works offline, on this device'}</Text>
        </View>
        {chat.length > 0 && <IconButton icon="close" label="Clear the conversation" tint={color.onHeader} onPress={() => useApp.setState({ chat: [], chatAbout: undefined })} />}
      </View>
      <ScrollView ref={list} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, padding: space.l, gap: space.m, flexGrow: 1, justifyContent: 'flex-end' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
        {chat.length === 0 && (
          <View style={{ gap: space.xs }}>
            <Text kind="heading">What do you want to know?</Text>
            <Text tint={color.muted}>Not sure what you want? I can guess from your mood. Or ask for a dish, a swap, an amount, a timer, the next step, or how something in the app works. Short sentences work best.</Text>
          </View>
        )}
        {chat.map((m, i) => m.from === 'me'
          ? <View key={i} style={s.mine}><Text raw tint={color.onButton}>{m.offered ? inWords(m.text) : own(m.text)}</Text></View>
          : (
            <View key={i} style={[s.theirs, !!m.dishes?.length && s.wide]} accessibilityLiveRegion={i === chat.length - 1 ? 'polite' : 'none'}>
              <Text raw>{words(m)}</Text>
              {m.dishes?.map((d) => engine.recipe(d.id) && (
                <Pressable key={d.id} accessibilityRole="button" onPress={() => navigation.navigate('Recipe', { id: d.id })} style={({ pressed }) => [s.dish, pressed && { opacity: 0.75 }]}>
                  <View style={{ flexGrow: 1, flexShrink: 1 }}><Text kind="strong">{engine.recipe(d.id)!.title}</Text><Text raw kind="small" tint={color.muted}>{inWords(d.note)}</Text></View>
                  <Glyph name="next" size={20} tint={color.accent} />
                </Pressable>
              ))}
              {!!m.swaps?.length && m.swaps.map((c) => (m.used === c.sub
                ? <View key={c.sub} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><Glyph name="check" size={20} tint={color.leaf} /><Text raw kind="strong" tint={color.leaf} style={{ flexShrink: 1 }}>{inWords(c.label)}</Text></View>
                : cooking?.recipeId === c.recipeId && <Button key={c.sub} tone="plain" label={inWords(c.label)} onPress={() => swap(m, c)} style={{ alignSelf: 'flex-start', maxWidth: '100%' }} />))}
              {m.act && (m.done || (m.act.kind === 'pantry' && m.act.add?.every((id) => pantry.includes(id)))
                ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><Glyph name="check" size={20} tint={color.leaf} /><Text kind="strong" tint={color.leaf}>Done</Text></View>
                : <Button tone="plain" label={inWords(m.act.kind === 'cook' ? 'Open the recipe' : m.act.label)} onPress={() => act(m, m.act!)} style={{ alignSelf: 'flex-start', maxWidth: '100%' }} />)}
            </View>
          ))}
        {asks.length > 0 && <View style={s.wrap}>{asks.map((a) => <Chip key={a} label={inWords(a)} on={false} onPress={() => say(a, true)} />)}</View>}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        <Input accessibilityLabel={tr('Your question')} value={text} onChangeText={setText} onSubmitEditing={() => say(text)} submitBehavior="submit" returnKeyType="send" maxLength={200}
          placeholder={tr('Ask about cooking or the app')} placeholderTextColor={color.muted} style={s.input} />
        <IconButton icon="send" label="Send" tint={color.onButton} disabled={!text.trim()} onPress={() => say(text)} style={s.send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((color) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m },
  mine: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: color.button, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 10 },
  theirs: { alignSelf: 'flex-start', maxWidth: '92%', gap: space.m, backgroundColor: color.panel, borderRadius: 20, borderBottomLeftRadius: 6, padding: space.m, paddingHorizontal: 16 },
  // A bubble is as wide as its text. One with dishes needs a width of its own: on a phone, the dishes would otherwise be squeezed to the width of the first line.
  wide: { width: '92%' },
  dish: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 56, backgroundColor: color.surface, borderRadius: 14, paddingHorizontal: space.m, paddingVertical: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
  input: { flex: 1, minWidth: 0, minHeight: 50, borderRadius: 25, borderWidth: 2, borderColor: color.outline, paddingHorizontal: 18, fontFamily: font.regular, fontSize: 17, color: color.ink, backgroundColor: color.surface },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: color.button },
}));
