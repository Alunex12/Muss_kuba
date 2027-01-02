import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { kcalPer100, macrosPer100, macroText } from '@musskuba/core';
import { useApp } from '../data/store';
import { tr } from '../i18n/tr';
import { Food } from './art';
import { Button, IconButton, Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { SoonPicker } from './SoonPicker';
import { space } from './theme';

/** Opens when an ingredient in the kitchen is held: buy it, mark it to use soon, or both. */
export function HoldSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const color = useColor();
  const s = useStyles();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { engine, pantry, shopping, buyOne, addToPantry, setPantry, calories, macros } = useApp();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);
  const i = engine.ingredient(id);
  const home = pantry.includes(id);
  const listed = shopping.some((x) => x.id === id && !x.done);
  const kcal = kcalPer100(i);
  const grams = macrosPer100(i);
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={onClose} style={s.shade} />
      <View style={s.sheet}>
        <View style={s.head}>
          <View style={s.dish}><Food id={id} size={36} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text kind="heading">{i.name}</Text>
            {calories && kcal !== undefined && <Text kind="small" tint={color.muted}>{`In 100 g: ${Math.round(kcal)} kcal`}</Text>}
            {macros && grams && <Text kind="small" tint={color.muted}>{macroText(grams)}</Text>}
          </View>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: insets.bottom + space.l, gap: space.l }}>
          {listed
            ? <Button tone="plain" icon="check" label="On your list. Open it" onPress={() => { onClose(); nav.navigate('Shopping'); }} />
            : <Button icon="list" label="Add to the shopping list" onPress={() => buyOne(id)} />}
          {home ? (
            <View style={{ gap: space.s }}>
              <Text kind="strong">Use it soon</Text>
              <SoonPicker id={id} />
            </View>
          ) : <Button tone="plain" icon="plus" label="Add to my kitchen" onPress={() => addToPantry([id])} />}
          {home && <Button tone="danger" label="Remove from my kitchen" onPress={() => { onClose(); setPantry(pantry.filter((x) => x !== id)); }} />}
        </ScrollView>
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16,28,68,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, marginHorizontal: 'auto', maxWidth: 640, maxHeight: '88%', backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingStart: space.l, paddingEnd: space.s, paddingVertical: space.m },
  dish: { width: 52, height: 52, borderRadius: 26, backgroundColor: color.dish, alignItems: 'center', justifyContent: 'center' },
}));
