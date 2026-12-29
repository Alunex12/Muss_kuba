import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dishesOf, joinWords, lineOf, listAsText, type ToBuy } from '@musskuba/core';
import { useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph } from '../ui/art';
import { Button, Empty, IconButton, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { useFontScale } from '../ui/system';
import { page, space } from '../ui/theme';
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
  const { engine, shopping, setShopping, addToPantry } = useApp();
  const [note, setNote] = useState<string | null>(null);
  /** The list before the last thing was removed, for Undo. */
  const [before, setBefore] = useState<ToBuy[] | null>(null);
  const ticked = shopping.filter((x) => x.done);
  const left = shopping.length - ticked.length;
  const remove = (keep: ToBuy[]) => { setBefore(shopping); setShopping(keep); setNote(null); };
  const store = () => {
    addToPantry(ticked.map((x) => x.id));
    setShopping(shopping.filter((x) => !x.done));
    setBefore(null);
    setNote(`${ticked.length === 1 ? 'It’s' : 'They’re'} in your kitchen now.`);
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
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>Shopping list</Text>
      </View>
      <ScrollView contentContainerStyle={{ ...page, paddingVertical: space.m }}>
        {shopping.length === 0 && <Empty title={note ? 'All done' : 'Nothing to buy'} text={note ?? 'Open a dish you’d like to cook, and tap “Add missing items to list”.'} action={<Button label="Find a dish" onPress={() => navigation.navigate('Home', { screen: 'Recipes' })} />} />}
        {shopping.map((x) => {
          const line = lineOf(x, engine);
          const dishes = dishesOf(x, engine);
          return (
            <View key={x.id} style={s.row}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: x.done }} accessibilityLabel={tr(line)} onPress={() => { setNote(null); setShopping(shopping.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y))); }} style={({ pressed }) => [s.pick, pressed && { opacity: 0.7 }]}>
                <View style={[s.box, x.done && { backgroundColor: color.button, borderColor: color.button }]}>{x.done && <Glyph name="check" size={18} tint={color.onButton} />}</View>
                <Food id={x.id} size={34} />
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
                  <Text kind="strong" tint={x.done ? color.muted : color.ink} style={x.done ? { textDecorationLine: 'line-through' } : undefined}>{line}</Text>
                  {dishes.length > 0 && <Text kind="small" tint={color.muted}>For {joinWords(dishes)}</Text>}
                </View>
              </Pressable>
              <IconButton icon="close" label={`Remove ${line}`} tint={color.muted} onPress={() => remove(shopping.filter((y) => y.id !== x.id))} />
            </View>
          );
        })}
        {/* With very large text the buttons would fill half a small screen, so they scroll with the list. */}
        {large && foot}
      </ScrollView>
      {!large && foot}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m },
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: space.l, paddingEnd: space.s, gap: space.xs },
  pick: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 6 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
}));
