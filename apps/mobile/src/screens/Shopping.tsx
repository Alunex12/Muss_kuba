import { useRef, useState } from 'react';
import { Platform, KeyboardAvoidingView, Pressable, ScrollView, Share, View, type TextInputInstance } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { byAisle, dishesOf, joinWords, lineOf, listAsText, suggestFoods, type ToBuy } from '@musskuba/core';
import { useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph } from '../ui/art';
import { Button, Empty, IconButton, Input, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { useFontScale } from '../ui/system';
import { font, page, space } from '../ui/theme';
import { groups } from './Ingredient';
import { tr } from '../i18n/tr';

/** Opens the phone's share sheet. A browser without one gets the text on its clipboard. */
async function share(message: string): Promise<string | null> {
  if (Platform.OS !== 'web') { await Share.share({ message }); return null; }
  try { await navigator.clipboard.writeText(message); return 'Copied. Paste it in a message.'; } catch { return 'This browser doesn’t let the preview copy text. On a phone, this opens the share menu.'; }
}

export function Shopping({ navigation }: NativeStackScreenProps<Stack, 'Shopping'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const large = useFontScale() > 1.5;
  const { engine, shopping, setShopping, addToPantry, buy } = useApp();
  const [typed, setTyped] = useState('');
  const field = useRef<TextInputInstance>(null);
  const [note, setNote] = useState<string | null>(null);
  /** The list before the last thing was removed, for Undo. */
  const [before, setBefore] = useState<ToBuy[] | null>(null);
  const ticked = shopping.filter((x) => x.done);
  const left = shopping.length - ticked.length;
  const remove = (keep: ToBuy[]) => { setBefore(shopping); setShopping(keep); setNote(null); };
  const store = () => {
    // Paper towels and the like aren't ingredients, so they only leave the list.
    addToPantry(ticked.filter((x) => !x.name).map((x) => x.id));
    setShopping(shopping.filter((x) => !x.done));
    setBefore(null);
    setNote(`${ticked.length === 1 ? 'It’s' : 'They’re'} in your kitchen now.`);
  };

  const ideas = suggestFoods(typed, engine.catalog.ingredients);
  const add = (text: string) => { if (!buy(text)) return; setBefore(null); setNote(null); setTyped(''); field.current?.focus(); };
  /** A suggestion replaces the word that is being typed, and keeps the amount and what stands before it. */
  const pick = (name: string) => {
    const [, head, qty] = /^([\s\S]*[,;،\n])?\s*([\d\s/.,¼½¾⅓⅔⅛]*(?:(?:kg|g|ml|cl|l|cups?|tbsp|tsp|oz|lbs?|cans?|cloves?)\s+)?)/i.exec(typed)!;
    add(`${head ?? ''} ${qty ?? ''}${name}`);
  };
  const aisles = byAisle(shopping.filter((x) => !x.done), engine, groups.map(([id]) => id));
  const row = (x: ToBuy) => {
    const line = lineOf(x, engine);
    const dishes = dishesOf(x, engine);
    return (
      <View key={x.id} style={s.row}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: x.done }} accessibilityLabel={tr(line)} onPress={() => { setNote(null); setShopping(shopping.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y))); }} style={({ pressed }) => [s.pick, pressed && { opacity: 0.7 }]}>
          <View style={[s.box, x.done && { backgroundColor: color.button, borderColor: color.button }]}>{x.done && <Glyph name="check" size={18} tint={color.onButton} />}</View>
          {x.name ? <View style={s.other}><Glyph name="list" size={18} tint={color.muted} /></View> : <Food id={x.id} size={34} />}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
            <Text kind="strong" tint={x.done ? color.muted : color.ink} style={x.done ? { textDecorationLine: 'line-through' } : undefined}>{line.charAt(0).toUpperCase() + line.slice(1)}</Text>
            {dishes.length > 0 && <Text kind="small" tint={color.muted}>For {joinWords(dishes)}</Text>}
          </View>
        </Pressable>
        <IconButton icon="close" label={`Remove ${line}`} tint={color.muted} onPress={() => remove(shopping.filter((y) => y.id !== x.id))} />
      </View>
    );
  };

  const foot = (
    <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
      <View style={{ ...page, gap: space.s }}>
        {note && shopping.length > 0 && <Text accessibilityLiveRegion="polite">{note}</Text>}
        {ticked.length > 0 && <Button label={`Put ${ticked.length === 1 ? 'the ticked item' : `${ticked.length} ticked items`} in my kitchen`} onPress={store} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {left > 0 && <Button tone="plain" label="Share list" onPress={() => { share(listAsText(shopping, engine).split('\n').map(tr).join('\n')).then(setNote, () => {}); }} style={{ flexGrow: 1 }} />}
          {shopping.length > 0 && <Button tone="danger" label="Clear list" onPress={() => remove([])} style={{ flexGrow: 1 }} />}
          {before && <Button tone="plain" label="Undo" onPress={() => { setShopping(before); setBefore(null); }} style={{ flexGrow: 1 }} />}
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.top, { paddingTop: insets.top + space.s }]}>
      <View style={s.head}>
        <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>Shopping list</Text>
      </View>
        <View style={{ ...page, paddingHorizontal: space.s }}>
          <View style={s.field}>
            <Input ref={field} value={typed} onChangeText={setTyped} onSubmitEditing={() => add(typed)} submitBehavior="submit" returnKeyType="done" placeholder={tr('Add anything, like “2 onions, milk”')} placeholderTextColor={color.muted} accessibilityLabel={tr('Add to the list')} style={s.input} />
            <IconButton icon="plus" label="Add to the list" tint={color.onButter} disabled={typed.trim() === ''} onPress={() => add(typed)} style={s.plus} />
          </View>
          {ideas.length > 0 && (
            <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: space.s }} contentContainerStyle={{ gap: space.s }}>
              {ideas.map((i) => (
                <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={tr(`Add ${i.name}`)} onPress={() => pick(i.name)} style={({ pressed }) => [s.idea, pressed && { opacity: 0.75 }]}>
                  <Food id={i.id} size={26} /><Text style={{ fontFamily: font.medium }}>{i.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, paddingBottom: space.m }}>
        {shopping.length === 0 && <Empty title={note ? 'All done' : 'Nothing to buy'} text={note ?? 'Type what you need above. Or open a dish, and add what it’s missing.'} action={<Button label="Find a dish" onPress={() => navigation.navigate('Home', { screen: 'Recipes' })} />} />}
        {aisles.map(({ aisle, items }) => (
          <View key={aisle ?? 'other'}>
            <Text kind="small" tint={color.muted} accessibilityRole="header" style={[s.aisle, { fontFamily: font.bold }]}>{aisle ? groups.find(([id]) => id === aisle)![1] : 'Other'}</Text>
            {items.map(row)}
          </View>
        ))}
        {ticked.length > 0 && (
          <View>
            <Text kind="small" tint={color.muted} accessibilityRole="header" style={[s.aisle, { fontFamily: font.bold }]}>In your basket</Text>
            {ticked.map(row)}
          </View>
        )}
        {/* With very large text the buttons would fill half a small screen, so they scroll with the list. */}
        {large && foot}
      </ScrollView>
      {!large && (shopping.length > 0 || before) && foot}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((color) => ({
  top: { backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingBottom: space.s },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderRadius: 27, paddingStart: 20, paddingEnd: 3, backgroundColor: color.surface },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: font.regular, fontSize: 17, color: color.ink },
  plus: { backgroundColor: color.butter },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, borderRadius: 24, paddingStart: 10, paddingEnd: 16, backgroundColor: color.surface },
  aisle: { paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: space.xs },
  other: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: color.panel },
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: space.l, paddingEnd: space.s, gap: space.xs },
  pick: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 6 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
}));
