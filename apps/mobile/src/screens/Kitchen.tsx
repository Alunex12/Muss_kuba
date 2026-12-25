import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { joinWords, matchIngredient, type Category, type Ingredient } from '@musskuba/core';
import { useApp, useSuggestions } from '../data/store';
import { Food, Glyph } from '../ui/art';
import { Button, ChatButton, Chip, Empty, Header, IconButton, Text } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { font, space } from '../ui/theme';
import { groups } from './Ingredient';

const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const Tile = memo(function Tile({ item, on, onPress }: { item: Ingredient; on: boolean; onPress: (id: string) => void }) {
  const color = useColor();
  const s = useStyles();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={item.name} onPress={() => onPress(item.id)} style={s.tile}>
      <View style={[s.dish, on && s.dishOn]}>
        <Food id={item.id} size={42} />
        {on && <View style={s.tick}><Glyph name="check" size={14} tint={color.onHeader} /></View>}
      </View>
      <Text kind="small" numberOfLines={2} style={{ textAlign: 'center', fontFamily: on ? font.bold : font.regular }}>{item.name}</Text>
    </Pressable>
  );
});

export function Kitchen() {
  const nav = useNavigation();
  const color = useColor();
  const s = useStyles();
  const { engine, pantry, prefs, toggle, setPantry, custom, addToPantry } = useApp();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Category | 'all'>('all');
  const [cleared, setCleared] = useState<string[] | null>(null);
  const suggestions = useSuggestions();
  const ready = suggestions.filter((x) => x.missing.length === 0).length;

  const chosen = useMemo(() => new Set(pantry), [pantry]);
  const onToggle = useMemo(() => (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setCleared(null);
    toggle(id);
  }, [toggle]);

  const sections = useMemo(() => {
    const q = plain(query.trim());
    const items = engine.catalog.ingredients.filter((i) =>
      !prefs.staples.includes(i.id) && engine.allowed(i.id, prefs) &&
      (q ? [i.name, i.many, ...(i.aliases ?? [])].some((n) => plain(n).includes(q)) : group === 'all' || i.category === group));
    return groups.map(([id, title]) => ({ id, title, items: items.filter((i) => i.category === id) })).filter((x) => x.items.length);
  }, [engine, prefs, query, group]);

  const typed = query.trim();
  const exact = typed ? engine.catalog.ingredients.find((i) => [i.name, i.one, i.many, ...(i.aliases ?? [])].some((n) => plain(n) === plain(typed))) : undefined;
  // "Chopped onions" is Onion. Offering that keeps one ingredient from being added twice.
  const twin = typed.length > 1 && !exact ? matchIngredient(engine.catalog.ingredients, typed) : undefined;
  const own = engine.catalog.ingredients.filter((i) => i.custom);
  const staples = joinWords(prefs.staples.map((id) => engine.ingredient(id).many));

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="What’s in your kitchen?" action={<ChatButton onPress={() => nav.navigate('Chat')} />}>
        <View style={s.search}>
          <Glyph name="search" size={20} tint={color.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Find an ingredient" placeholderTextColor={color.muted}
            accessibilityLabel="Find an ingredient" autoCorrect={false} returnKeyType="search" style={s.input} />
          {query !== '' && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
        </View>
        {query === '' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l, flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}>
            <Chip dark label="All" on={group === 'all'} onPress={() => setGroup('all')} />
            {groups.map(([id, title]) => <Chip dark key={id} label={title} on={group === id} onPress={() => setGroup(id)} />)}
          </ScrollView>
        )}
      </Header>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space.xl }}>
        {query === '' && (
          <Pressable accessibilityRole="button" onPress={() => nav.navigate('Add')} style={({ pressed }) => [s.own, pressed && { opacity: 0.8 }]}>
            <Glyph name="plus" size={22} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text kind="strong">Add your own recipe</Text>
              <Text kind="small">From a photo, a video or a link</Text>
            </View>
            <Glyph name="next" size={20} />
          </Pressable>
        )}
        {sections.map((sec) => (
          <View key={sec.id} style={{ paddingTop: space.l }}>
            <Text kind="heading" style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>{sec.title}</Text>
            <View style={s.grid}>{sec.items.map((i) => <Tile key={i.id} item={i} on={chosen.has(i.id)} onPress={onToggle} />)}</View>
          </View>
        ))}
        {sections.length === 0 && exact && (prefs.staples.includes(exact.id)
          ? <Empty title={`You always have ${exact.many}`} text="It already counts as in stock, so there’s nothing to pick." />
          : <Empty title={`${exact.name}: hidden by your preferences`} text="You avoid it, or it doesn’t fit your diet. You can change this in Preferences." />)}
        {typed.length > 1 && !exact && (
          <View style={{ padding: space.l, paddingTop: space.xl, gap: space.m, alignItems: 'flex-start' }}>
            {twin && !sections.some((x) => x.items.includes(twin)) && !prefs.staples.includes(twin.id) ? (
              <>
                <View style={{ gap: space.xs }}><Text kind="heading">That’s {twin.name}</Text><Text tint={color.muted}>It’s already in the app under that name.</Text></View>
                <Button label={chosen.has(twin.id) ? 'Already in your kitchen' : `Add ${twin.name}`} disabled={chosen.has(twin.id)} onPress={() => { addToPantry([twin.id]); setCleared(null); setQuery(''); }} />
              </>
            ) : (
              <View style={{ gap: space.xs }}>
                <Text kind="heading">{sections.length ? 'Not the one you meant?' : `Nothing called “${typed}”`}</Text>
                <Text tint={color.muted}>Add it yourself, with your own icon. It counts toward recipes you add.</Text>
              </View>
            )}
            <Button tone={twin ? 'plain' : 'cobalt'} icon="plus" label={`Add “${typed}” as new`} onPress={() => { setCleared(null); setQuery(''); nav.navigate('Ingredient', { name: typed }); }} />
          </View>
        )}
        {query === '' && (
          <View style={{ paddingTop: space.xl, gap: space.m }}>
            <Text kind="heading" style={{ paddingHorizontal: space.l }}>Your own ingredients</Text>
            {own.length > 0 && <View style={[s.wrap, { paddingHorizontal: space.l }]}>{own.map((i) => (
              <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={`Edit ${i.name}`} onPress={() => nav.navigate('Ingredient', { id: i.id })} style={({ pressed }) => [s.mine, pressed && { opacity: 0.75 }]}>
                <Food id={i.id} size={28} /><Text style={{ fontFamily: font.medium }}>{i.name}</Text>
              </Pressable>
            ))}</View>}
            <Button tone="plain" icon="plus" label="Add your own ingredient" onPress={() => { setCleared(null); nav.navigate('Ingredient'); }} style={{ marginHorizontal: space.l, alignSelf: 'flex-start' }} />
          </View>
        )}
        {staples !== '' && query === '' && (
          <Text kind="small" tint={color.muted} style={{ padding: space.l }}>We assume you always have {staples}. You can change this in Preferences.</Text>
        )}
      </ScrollView>

      <View style={s.dock}>
        {pantry.length === 0 ? (
          <>
            <Text kind="strong" tint={color.onHeader} style={{ flex: 1 }}>{cleared ? 'Kitchen cleared' : 'Tap what you have at home'}</Text>
            {cleared && <Button tone="butter" label="Undo" onPress={() => { setPantry(cleared); setCleared(null); }} />}
          </>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Text kind="strong" tint={color.onHeader}>{pantry.length} {pantry.length === 1 ? 'ingredient' : 'ingredients'}</Text>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { setCleared(pantry); setPantry([]); }}>
                <Text kind="small" tint="#D5DEF8" style={{ textDecorationLine: 'underline' }}>Clear all</Text>
              </Pressable>
            </View>
            <Button tone="butter" onPress={() => nav.navigate('Home', { screen: 'Recipes' })}
              label={ready ? `Cook ${ready} ${ready === 1 ? 'dish' : 'dishes'}` : 'See ideas'} />
          </>
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  own: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.band, paddingHorizontal: space.l, paddingVertical: space.m },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  mine: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44, paddingLeft: 8, paddingRight: 16, borderRadius: 22, backgroundColor: color.panel },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: color.surface, borderRadius: 24, paddingLeft: 16, paddingRight: 4, minHeight: 48 },
  input: { flex: 1, minWidth: 0, fontFamily: font.regular, fontSize: 17, color: color.ink, paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.s, rowGap: space.m },
  tile: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  dish: { width: 72, height: 72, borderRadius: 36, backgroundColor: color.dish, borderWidth: 3, borderColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  dishOn: { backgroundColor: color.dishOn, borderColor: color.accent },
  tick: { position: 'absolute', right: -3, top: -3, width: 24, height: 24, borderRadius: 12, backgroundColor: color.header, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.surface },
  dock: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 78, backgroundColor: color.header, paddingHorizontal: space.l, paddingVertical: space.m },
}));
