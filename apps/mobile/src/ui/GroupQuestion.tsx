import { useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { excludedTraits, groupName, groupsOf, joinWords, type Trait } from '@musskuba/core';
import { useApp } from '../data/store';
import { Food, Glyph } from './art';
import { Button, IconButton, Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { space } from './theme';
import { tr } from '../i18n/tr';

/**
 * "Only sesame seeds, or all sesame?" Shown when an ingredient from an allergen group is added to "Never use",
 * and once after the update for the ones that were already there. The whole group is chosen to begin with.
 */
export function GroupQuestion() {
  const asking = useApp((x) => x.asking);
  const old = useApp((x) => x.askGroups[0]);
  const [later, setLater] = useState(false);
  const id = asking ?? (later ? undefined : old);
  return id ? <Sheet key={id} id={id} updated={!asking} onClose={() => (asking ? useApp.setState({ asking: null }) : setLater(true))} /> : null;
}

function Sheet({ id, updated, onClose }: { id: string; updated: boolean; onClose: () => void }) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, prefs, answerGroups } = useApp();
  const item = engine.ingredient(id);
  const out = excludedTraits(prefs);
  const groups = groupsOf(item).filter((g) => !out.has(g));
  const [picked, setPicked] = useState<Trait[]>(groups);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);

  const lower = (g: Trait) => groupName(g).toLowerCase();
  const others = (g: Trait) => engine.catalog.ingredients.filter((i) => i.id !== id && !i.custom && i.traits.includes(g)).map((i) => i.many);
  const some = (list: string[]) => (list.length > 5 ? `${list.slice(0, 4).join(', ')} and ${list.length - 4} more` : joinWords(list));
  const all = joinWords(picked.map(lower));

  const option = (key: string, on: boolean, title: string, note: string, press: () => void) => (
    <Pressable key={key} accessibilityRole={groups.length > 1 ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} onPress={press} style={[s.option, on && { backgroundColor: color.tint, borderColor: color.accent }]}>
      <View style={[s.mark, on && { backgroundColor: color.button, borderColor: color.button }]}>{on && <Glyph name="check" size={16} tint={color.onButton} />}</View>
      <View style={{ flex: 1, minWidth: 0 }}><Text kind="strong">{title}</Text><Text kind="small">{note}</Text></View>
    </Pressable>
  );

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={onClose} style={s.shade} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        <View style={s.head}>
          <Food id={id} size={44} />
          <Text kind="heading" style={{ flex: 1 }}>{updated ? `You never use ${item.many}` : `Never use ${item.many}`}</Text>
          {!updated && <IconButton icon="close" label="Close" onPress={onClose} />}
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.l, gap: space.m, paddingBottom: space.m }}>
          <Text>{updated ? 'New in this version: you can leave out a whole group. Choose what you mean, and we won’t ask again.' : 'Choose the whole group if it’s an allergy.'}</Text>
          {groups.map((g) => option(g, picked.includes(g), `All ${lower(g)}`, others(g).length ? `Also leaves out ${some(others(g))}.` : 'Everything in this group.', () => setPicked(groups.length > 1 && picked.includes(g) ? picked.filter((x) => x !== g) : [...picked.filter((x) => x !== g), g])))}
          {option('only', picked.length === 0, `Only ${item.many}`, `Dishes with other ${joinWords(groups.map(lower))} can still show up.`, () => setPicked([]))}
        </ScrollView>
        <View style={{ paddingHorizontal: space.l }}><Button label={picked.length ? `Leave out all ${all}` : `Leave out only ${item.many}`} onPress={() => answerGroups(id, picked)} /></View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16,28,68,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '85%', backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingStart: space.l, paddingEnd: space.s, paddingVertical: space.m, minHeight: 72 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.m, borderWidth: 2, borderColor: color.outline, borderRadius: 16, padding: space.m, minHeight: 64 },
  mark: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
}));
