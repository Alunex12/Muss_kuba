import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, daysUntil, dayText, isPast, soonText } from '@musskuba/core';
import { useApp, useToday } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph } from '../ui/art';
import { Button, Chip, Empty, IconButton, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { page, space } from '../ui/theme';
import { tr } from '../i18n/tr';

const choices: [string, number][] = [['Today', 0], ['Tomorrow', 1], ['3 days', 3], ['1 week', 7]];

/** What to use soon: everything in the kitchen, with a mark and, if someone wants, a date. */
export function Soon({ route, navigation }: NativeStackScreenProps<Stack, 'Soon'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, pantry, soon, setSoon, setPantry } = useApp();
  const today = useToday();
  const [open, setOpen] = useState<string | null>(route.params?.id ?? null);
  // The order is fixed while the screen is open, so a row doesn't jump away when it gets a date.
  const [order] = useState(() => {
    const rank = (id: string) => (!(id in soon) ? 1e6 : soon[id] ? daysUntil(soon[id], today) : 3);
    return [...pantry].sort((a, b) => Number(b === route.params?.id) - Number(a === route.params?.id) || rank(a) - rank(b) || tr(engine.ingredient(a).name).localeCompare(tr(engine.ingredient(b).name)));
  });
  const items = order.filter((id) => pantry.includes(id));

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>Use it soon</Text>
      </View>
      <ScrollView contentContainerStyle={{ ...page, paddingBottom: insets.bottom + space.xl }}>
        {items.length === 0
          ? <Empty title="Your kitchen is empty" text="Pick what you have at home first. Then you can mark what to use soon." action={<Button label="Pick ingredients" onPress={() => navigation.navigate('Home', { screen: 'Kitchen' })} />} />
          : <Text tint={color.muted} style={{ padding: space.l, paddingBottom: space.s }}>Tap what you want to finish. Dishes that use it come first. The date is your own reminder and doesn’t say whether food is still safe.</Text>}
        {items.map((id) => {
          const i = engine.ingredient(id);
          const by = soon[id];
          const on = by !== undefined;
          const past = on && isPast(by, today);
          const left = by ? daysUntil(by, today) : null;
          const expanded = open === id;
          return (
            <View key={id} style={expanded ? s.open : undefined}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={tr(`${i.name}${on ? `, ${soonText(by, today)}` : ''}`)} onPress={() => setOpen(expanded ? null : id)} style={({ pressed }) => [s.row, pressed && { opacity: 0.75 }]}>
                <Food id={id} size={36} />
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
                  <Text kind="strong">{i.name}</Text>
                  {on && <Text kind="small" tint={color.amber}>{soonText(by, today)}{by ? `, ${dayText(by)}` : ''}</Text>}
                </View>
                <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}><Glyph name="next" fixed size={20} tint={color.muted} /></View>
              </Pressable>
              {expanded && (
                <View style={s.choices}>
                  <View style={s.wrap}>
                    <Chip label="Not marked" on={!on} onPress={() => setSoon(id, null)} />
                    <Chip label="Soon, no date" on={by === ''} onPress={() => setSoon(id, '')} />
                    {choices.map(([label, n]) => <Chip key={n} label={label} on={left === n} onPress={() => setSoon(id, addDays(today, n))} />)}
                  </View>
                  {by ? (
                    <View style={[s.wrap, { alignItems: 'center' }]}>
                      <IconButton icon="minus" label="One day earlier" onPress={() => setSoon(id, addDays(by, -1))} />
                      <Text kind="strong" accessibilityLiveRegion="polite" style={{ minWidth: 120, textAlign: 'center' }}>{dayText(by)}</Text>
                      <IconButton icon="plus" label="One day later" onPress={() => setSoon(id, addDays(by, 1))} />
                    </View>
                  ) : null}
                  {past && (
                    <View style={{ gap: space.s, alignItems: 'flex-start' }}>
                      <Text>This is past your date. Check it before you use it. It no longer moves dishes up.</Text>
                      <Button tone="danger" label="Remove from my kitchen" onPress={() => { setOpen(null); setPantry(pantry.filter((x) => x !== id)); }} />
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingHorizontal: space.l, paddingVertical: 6 },
  open: { backgroundColor: color.panel },
  choices: { paddingHorizontal: space.l, paddingBottom: space.l, gap: space.m },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
}));
