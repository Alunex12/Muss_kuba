import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hintedTraits, matchIngredient, type Category, type Ingredient as Item, type Trait } from '@musskuba/core';
import { iconPhoto } from '../data/pictures';
import { useApp } from '../data/store';
import type { Stack } from '../nav';
import { drawings, FoodIcon } from '../ui/art';
import { Button, Chip, IconButton, Text, Input } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { font, page, space } from '../ui/theme';
import { tr } from '../i18n/tr';

export const groups: [Category, string][] = [
  ['vegetables', 'Vegetables'], ['protein', 'Protein'], ['dairy', 'Dairy'], ['cupboard', 'Cupboard'], ['fruit', 'Fruit and herbs'], ['spices', 'Spices'],
];
const contents: [Trait, string][] = [['meat', 'Meat'], ['fish', 'Fish'], ['shellfish', 'Shellfish'], ['dairy', 'Dairy'], ['egg', 'Egg'], ['gluten', 'Gluten'], ['nuts', 'Nuts'], ['soy', 'Soy'], ['sesame', 'Sesame'], ['honey', 'Honey']];

const jars = ['#1B3FAB', '#C62F1C', '#E0A21B', '#2E8B4A', '#5B2F82', '#8A4B22', '#E8743B', '#3A3A40'];
const emojis = ['🌶️', '🥬', '🌽', '🥔', '🥕', '🧄', '🧅', '🍄', '🫑', '🥒', '🫛', '🥦', '🍠', '🍆', '🥑', '🫒', '🍅', '🍓', '🫐', '🍇', '🍊', '🍍', '🥭', '🍑', '🍒', '🍐', '🍈', '🍉', '🥝', '🥥', '🌰', '🥜', '🫘', '🫚', '🌿', '🍗', '🥩', '🍖', '🐟', '🦐', '🦑', '🦀', '🥚', '🧀', '🥛', '🧈', '🍞', '🥖', '🫓', '🥐', '🍝', '🍜', '🍚', '🥣', '🍯', '🧂', '🍫', '🍵', '☕', '🫙', '🥫', '🧊'];
const kinds = { art: 'Drawing', jar: 'Jar', emoji: 'Emoji', photo: 'Photo' } as const;
type Kind = keyof typeof kinds;

/** Add an ingredient of your own, or change one. */
export function Ingredient({ route, navigation }: NativeStackScreenProps<Stack, 'Ingredient'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, custom, pantry, saveCustom, removeCustom, addToPantry } = useApp();
  const old = engine.catalog.ingredients.find((i) => i.id === route.params?.id && i.custom);
  const [name, setName] = useState(old?.name ?? route.params?.name ?? '');
  const [category, setCategory] = useState<Category>(old?.category ?? 'cupboard');
  const [picked, setPicked] = useState<Trait[] | null>(old?.checked ? old.traits : null);
  const [icon, setIcon] = useState(old?.icon ?? 'jar:#1B3FAB');
  const [kind, setKind] = useState<Kind>(icon.startsWith('data:') ? 'photo' : (icon.split(':')[0] as Kind));
  const [kcal, setKcal] = useState(old?.kcal === undefined ? '' : String(old.kcal));
  const [error, setError] = useState<string | null>(null);

  const typed = name.trim().replace(/\s+/g, ' ');
  // Guesses from the name are a start. Tapping any of them makes the list the person's own.
  const guessed = useMemo(() => [...new Set([...(old?.traits ?? []), ...hintedTraits(typed)])], [old, typed]);
  const traits = picked ?? guessed;
  const twin = useMemo(() => (typed.length > 1 ? matchIngredient(engine.catalog.ingredients.filter((i) => i.id !== old?.id), typed) : undefined), [engine, old, typed]);

  const photo = () => { iconPhoto().then((found) => { if (found) { setIcon(found); setError(null); } }, () => setError('That picture couldn’t be used. Try another one.')); };
  const save = () => {
    if (!/\p{L}/u.test(typed)) { setError('Give the ingredient a name.'); return; }
    const rename = !old || typed !== old.name;
    // Shown the way it was typed: "Nutella" keeps its capital.
    const words = typed;
    // Tapping the list again answers the questions that were added after it was first filled in.
    const { unsure, kcal: _, ...before } = old ?? { unsure: undefined };
    const energy = Number(kcal.replace(',', '.'));
    const item: Item = {
      ...(old ? { ...(before as Item), ...(unsure && picked === old.traits ? { unsure } : {}) } : { id: `my_${Date.now().toString(36)}` }), name: rename ? typed.charAt(0).toUpperCase() + typed.slice(1) : old.name,
      one: rename ? words : old.one, many: rename ? words : old.many, category, traits, icon, custom: true, checked: picked !== null || !!old?.checked, ...(kcal.trim() && energy >= 0 && energy <= 900 ? { kcal: energy } : {}),
    };
    saveCustom(item);
    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => navigation.goBack()} />
        <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>{old ? 'Edit ingredient' : 'Add an ingredient'}</Text>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, padding: space.l, gap: space.l, paddingBottom: space.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
          <View style={s.dish}><FoodIcon icon={icon} size={60} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text kind="strong">Name</Text>
            <Input accessibilityLabel={tr('Name')} value={name} onChangeText={(t) => { setName(t); setError(null); }} maxLength={40} placeholder={tr('Like harissa or okra')} placeholderTextColor={color.muted} style={s.input} />
          </View>
        </View>
        {twin && (
          <View style={s.twin}>
            <Text>That’s the same as <Text style={{ fontFamily: font.bold }}>{twin.name}</Text>, which is already in the app. Using it keeps your recipes and swaps working.</Text>
            <Button tone="plain" label={pantry.includes(twin.id) ? 'Already in your kitchen' : `Use ${twin.name}`} disabled={pantry.includes(twin.id)} onPress={() => { addToPantry([twin.id]); navigation.goBack(); }} />
          </View>
        )}

        <View style={{ gap: space.m }}>
          <Text kind="heading">Icon</Text>
          <View style={s.wrap}>{(Object.keys(kinds) as Kind[]).map((k) => <Chip key={k} label={kinds[k]} on={kind === k} onPress={() => setKind(k)} />)}</View>
          {kind === 'photo' ? (
            <View style={{ gap: space.s, alignItems: 'flex-start' }}>
              <Button icon="photo" tone="plain" label={icon.startsWith('data:') ? 'Choose another photo' : 'Choose a photo'} onPress={photo} />
              <Text kind="small" tint={color.muted}>It’s cut to a small square and stays on this device.</Text>
            </View>
          ) : (
            <View style={s.grid}>
              {(kind === 'art' ? drawings.map((d) => [`art:${d}`, d.replace(/_/g, ' ')]) : kind === 'jar' ? jars.map((c, i) => [`jar:${c}`, `Jar ${i + 1}`]) : emojis.map((e) => [`emoji:${e}`, e])).map(([value, label]) => (
                <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: icon === value }} accessibilityLabel={tr(label)} onPress={() => setIcon(value!)} style={[s.choice, icon === value && s.chosen]}>
                  <FoodIcon icon={value!} size={36} />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={{ gap: space.m }}>
          <Text kind="heading">Where does it belong?</Text>
          <View style={s.wrap}>{groups.map(([id, title]) => <Chip key={id} label={title} on={category === id} onPress={() => setCategory(id)} />)}</View>
        </View>
        <View style={{ gap: space.m }}>
          <View><Text kind="heading">What does it contain?</Text><Text kind="small" tint={color.muted}>Used to check dishes against your diet.</Text></View>
          <View style={s.wrap}>
            {contents.map(([t, label]) => <Chip multi key={t} label={label} on={traits.includes(t)} onPress={() => setPicked(traits.includes(t) ? traits.filter((x) => x !== t) : [...traits, t])} />)}
            <Chip multi label="None of these" on={picked !== null && picked.length === 0} onPress={() => setPicked(picked?.length === 0 ? null : [])} />
          </View>
        </View>
        <View style={{ gap: space.s }}>
          <View><Text kind="heading">Calories in 100 g</Text><Text kind="small" tint={color.muted}>Optional. It’s on the label.</Text></View>
          <Input accessibilityLabel={tr('Calories in 100 g')} value={kcal} onChangeText={setKcal} inputMode="decimal" maxLength={5} style={[s.input, { width: 140 }]} />
        </View>
        {old && custom.some((i) => i.id === old.id) && <Button tone="danger" label="Remove this ingredient" onPress={() => { navigation.goBack(); removeCustom(old.id); }} />}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
        {error && <Text tint={color.tomato} accessibilityLiveRegion="assertive">{error}</Text>}
        <Button label={old ? 'Save changes' : 'Add to my kitchen'} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((color) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m },
  dish: { width: 92, height: 92, borderRadius: 46, backgroundColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  input: { width: '100%', minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: color.outline, paddingHorizontal: 14, paddingVertical: 11, fontFamily: font.regular, fontSize: 17, color: color.ink, backgroundColor: color.surface },
  twin: { gap: space.m, borderRadius: 14, padding: space.m, backgroundColor: color.tint, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  choice: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.dish, borderWidth: 3, borderColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  chosen: { borderColor: color.accent, backgroundColor: color.dishOn },
  foot: { gap: space.s, paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
}));
