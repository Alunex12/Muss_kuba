import { memo, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { isPast, joinWords, kcalPer100, normalize as plain, matchIngredient, soonBadge, soonText, type Category, type Ingredient } from '@musskuba/core';
import { useApp, useSuggestions, useToday } from '../data/store';
import { Food, Glyph } from '../ui/art';
import { Button, ChatButton, Chip, Empty, Header, IconButton, Text, Input } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { useFontScale } from '../ui/system';
import { font, space } from '../ui/theme';
import { HoldSheet } from '../ui/HoldSheet';
import { groups } from './Ingredient';
import { tr } from '../i18n/tr';


/** As many columns as fit the longest words at this text size: four on a phone, up to eight on a tablet. */
export const columnsFor = (width: number, scale: number): number => Math.max(2, Math.min(8, Math.floor(width / (90 * Math.min(scale, 1.7)))));

export const Tile = memo(function Tile({ item, on, onPress, width, badge = '', spoken = '', kcal, onHold }: { /** Calories in 100 g. */ kcal?: number | undefined; item: Ingredient; on: boolean; onPress: (id: string) => void; width: `${number}%`; /** "2 days", for something to use soon. */ badge?: string; spoken?: string; onHold?: (id: string) => void }) {
  const color = useColor();
  const s = useStyles();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={tr(spoken ? `${item.name}, ${spoken}` : item.name)} onPress={() => onPress(item.id)} style={[s.tile, { width }]}
      {...(onHold ? { onLongPress: () => onHold(item.id), accessibilityActions: [{ name: 'more', label: tr('Shopping list and dates') }], onAccessibilityAction: () => onHold(item.id) } : {})}>
      <View style={[s.dish, on && s.dishOn]}>
        <Food id={item.id} size={42} />
        {on && <View style={s.tick}><Glyph name="check" size={14} tint={color.onHeader} /></View>}
        {on && badge !== '' && <View style={s.badge}><Text kind="small" tint={color.amber} maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 13, lineHeight: 16 }}>{badge}</Text></View>}
      </View>
      <Text kind="small" maxFontSizeMultiplier={1.7} style={{ textAlign: 'center', fontFamily: on ? font.bold : font.regular }}>{item.name}</Text>
      {kcal !== undefined && <Text kind="small" tint={color.muted} maxFontSizeMultiplier={1.7} style={{ textAlign: 'center', fontSize: 13, lineHeight: 16, marginTop: -4 }}>{Math.round(kcal)} kcal</Text>}
    </Pressable>
  );
});

export function Kitchen() {
  const nav = useNavigation();
  const color = useColor();
  const s = useStyles();
  const { engine, pantry, prefs, toggle, setPantry, custom, addToPantry, recent, shopping, soon, calories } = useApp();
  const per = (i: Ingredient) => (calories ? { kcal: kcalPer100(i) } : {});
  const today = useToday();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Category | 'all'>('all');
  const [held, setHeld] = useState<string | null>(null);
  const [cleared, setCleared] = useState<{ pantry: string[]; soon: typeof soon } | null>(null);
  const suggestions = useSuggestions();
  const scale = useFontScale();
  const insets = useSafeAreaInsets();
  const [wide, setWide] = useState(0);
  const columns = columnsFor((wide || 393) - 2 * space.s, scale);
  const ready = suggestions.filter((x) => x.missing.length === 0).length;

  const chosen = useMemo(() => new Set(pantry), [pantry]);
  const onToggle = useMemo(() => (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setCleared(null);
    toggle(id, columns);
  }, [toggle, columns]);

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

  const hold = useMemo(() => (id: string) => { Haptics.selectionAsync().catch(() => {}); setHeld(id); }, []);
  const mark = (id: string) => (soon[id] === undefined ? {} : { badge: soonBadge(soon[id], today), spoken: soonText(soon[id], today) });
  const marked = Object.keys(soon).filter((id) => chosen.has(id)).sort((a, b) => (soon[a] || '9').localeCompare(soon[b] || '9'));

  const toBuy = shopping.filter((x) => !x.done).length;
  // One row of what was used lately. Tapping there doesn't move anything, because a known ingredient keeps its place.
  const lately = recent.map((id) => engine.ingredient(id)).filter((i) => engine.allowed(i.id, prefs) && !prefs.staples.includes(i.id)).slice(0, columns);

  // Scrolling down slides the title away and leaves the search and the categories. Scrolling up brings it back.
  // The header lies over the list, so the ingredients never jump under a finger.
  const over = scale <= 1.5;
  const [title, setTitle] = useState(0);
  const [height, setHeight] = useState(234);
  const slide = useRef(new Animated.Value(0)).current;
  const track = useRef({ y: 0, turn: 0, small: false });
  const shrink = (small: boolean) => {
    if (track.current.small === small) return;
    track.current.small = small;
    Animated.timing(slide, { toValue: small ? 1 : 0, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = Math.max(0, Math.min(contentOffset.y, contentSize.height - layoutMeasurement.height));
    const t = track.current;
    // Measured from where the finger last changed direction, so a small wobble does nothing.
    if ((y > t.y) !== (t.y > t.turn)) t.turn = t.y;
    t.y = y;
    if (y < 40) shrink(false);
    else if (y - t.turn > 24) shrink(true);
    else if (t.turn - y > 24) shrink(false);
  };

  const header = (
      <Header title="What’s in your kitchen?" action={<><View><IconButton icon="list" label={toBuy ? `Shopping list, ${toBuy} to buy` : 'Shopping list'} tint={color.onHeader} onPress={() => nav.navigate('Shopping')} />{toBuy > 0 && <View pointerEvents="none" style={s.count}><Text kind="small" tint={color.onButter} maxFontSizeMultiplier={1.1} style={{ fontFamily: font.bold, fontSize: 13, lineHeight: 18 }}>{toBuy}</Text></View>}</View><ChatButton onPress={() => nav.navigate('Chat')} /></>} onTitle={setTitle}>
        <View style={s.search}>
          <Glyph name="search" size={20} tint={color.muted} />
          <Input value={query} onChangeText={setQuery} placeholder={tr('Find an ingredient')} placeholderTextColor={color.muted}
            accessibilityLabel={tr('Find an ingredient')} autoCorrect={false} returnKeyType="search" style={s.input} />
          {query !== '' && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
        </View>
        {query === '' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l, flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}>
            <Chip dark label="All" on={group === 'all'} onPress={() => setGroup('all')} />
            {groups.map(([id, title]) => <Chip dark key={id} label={title} on={group === id} onPress={() => setGroup(id)} />)}
          </ScrollView>
        )}
      </Header>
  );

  return (
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ flex: 1, backgroundColor: color.surface }}>
      <ScrollView keyboardShouldPersistTaps="handled" onScroll={over ? onScroll : undefined} scrollEventThrottle={32} contentContainerStyle={{ paddingTop: over ? height : 0, paddingBottom: space.xl }}>
        {/* With very large text a fixed header would fill a small screen, so it scrolls away with the list. */}
        {!over && header}
        {query === '' && (
          <View style={[s.quick, scale > 1.3 && { flexDirection: 'column' }]}>
            <Pressable accessibilityRole="button" onPress={() => nav.navigate('Add')} style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
              <View style={s.cardIcon}><Glyph name="plus" size={22} tint={color.accent} /></View>
              <Text kind="strong">Add your own recipe</Text>
              <Text kind="small" tint={color.muted}>From a photo, a video or a link</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => nav.navigate('Shopping')} style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
              <View style={s.cardIcon}><Glyph name="list" size={22} tint={color.accent} /></View>
              <Text kind="strong">Shopping list</Text>
              <Text kind="small" tint={color.muted}>{toBuy ? `${toBuy} to buy` : 'Add anything you need'}</Text>
            </Pressable>
          </View>
        )}
        {query === '' && pantry.length > 0 && (
          <Pressable accessibilityRole="button" onPress={() => nav.navigate('Soon')} style={({ pressed }) => [s.own, pressed && { opacity: 0.8 }]}>
            <Glyph name="timer" size={22} tint={marked.length ? color.amber : color.accent} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text kind="strong" tint={marked.length ? color.ink : color.accent}>Use it soon</Text>
              <Text kind="small">{marked.length ? `${marked.slice(0, 3).map((id) => `${engine.ingredient(id).name}${isPast(soon[id]!, today) ? ' (past your date)' : ''}`).join(', ')}${marked.length > 3 ? ` and ${marked.length - 3} more` : ''}` : 'Mark what has to be finished, and cook that first'}</Text>
            </View>
            <Glyph name="next" size={20} tint={color.accent} />
          </Pressable>
        )}
        {query === '' && group === 'all' && lately.length > 0 && (
          <View style={{ paddingTop: space.l }}>
            <Text kind="heading" style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>Recently used</Text>
            <View style={s.grid}>{lately.map((i) => <Tile key={i.id} item={i} on={chosen.has(i.id)} onPress={onToggle} onHold={hold} {...mark(i.id)} {...per(i)} width={`${100 / columns}%`} />)}</View>
          </View>
        )}
        {sections.map((sec) => (
          <View key={sec.id} style={{ paddingTop: space.l }}>
            <Text kind="heading" style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>{sec.title}</Text>
            <View style={s.grid}>{sec.items.map((i) => <Tile key={i.id} item={i} on={chosen.has(i.id)} onPress={onToggle} onHold={hold} {...mark(i.id)} {...per(i)} width={`${100 / columns}%`} />)}</View>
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
              <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={tr(`Edit ${i.name}`)} onPress={() => nav.navigate('Ingredient', { id: i.id })} style={({ pressed }) => [s.mine, pressed && { opacity: 0.75 }]}>
                <Food id={i.id} size={28} /><Text style={{ fontFamily: font.medium }}>{i.name}</Text>
              </Pressable>
            ))}</View>}
            <Button tone="plain" icon="plus" label="Add your own ingredient" onPress={() => { setCleared(null); nav.navigate('Ingredient'); }} style={{ marginHorizontal: space.l, alignSelf: 'flex-start' }} />
          </View>
        )}
        {staples !== '' && query === '' && (
          <Text kind="small" tint={color.muted} style={{ padding: space.l, paddingBottom: calories ? 0 : space.l }}>We assume you always have {staples}. You can change this in Preferences.</Text>
        )}
        {query === '' && <Text kind="small" tint={color.muted} style={{ paddingHorizontal: space.l, paddingTop: space.l }}>Hold an ingredient to put it on your shopping list, or to say when to use it.</Text>}
        {calories && query === '' && <Text kind="small" tint={color.muted} style={{ padding: space.l }}>Calories are for 100 g.</Text>}
      </ScrollView>
      {over && (
        <Animated.View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={[s.over, { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -(title + space.m + space.s)] }) }] }]}>{header}</Animated.View>
      )}
      {over && <View style={[s.over, { height: insets.top, backgroundColor: color.header }]} />}

      <View style={[s.dock, scale > 1.2 && { flexDirection: 'column', alignItems: 'stretch', gap: space.s }]}>
        {pantry.length === 0 ? (
          <>
            <Text kind="strong" tint={color.onHeader} style={scale > 1.2 ? undefined : { flex: 1 }}>{cleared ? 'Kitchen cleared' : 'Tap what you have at home'}</Text>
            {cleared && <Button tone="butter" label="Undo" onPress={() => { setPantry(cleared.pantry, cleared.soon); setCleared(null); }} />}
          </>
        ) : (
          <>
            <View style={scale > 1.2 ? { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.l } : { flex: 1 }}>
              <Text kind="strong" tint={color.onHeader}>{pantry.length} {pantry.length === 1 ? 'ingredient' : 'ingredients'}</Text>
              <Pressable accessibilityRole="button" onPress={() => { setCleared({ pantry, soon }); setPantry([]); }} style={{ minHeight: 48, minWidth: 64, justifyContent: 'center', alignSelf: 'flex-start', marginBottom: scale > 1.2 ? 0 : -14, marginTop: scale > 1.2 ? 0 : -6 }}>
                <Text kind="small" tint="#D5DEF8" style={{ textDecorationLine: 'underline' }}>Clear all</Text>
              </Pressable>
            </View>
            <Button tone="butter" onPress={() => nav.navigate('Home', { screen: 'Recipes' })}
              label={ready ? `Cook ${ready} ${ready === 1 ? 'dish' : 'dishes'}` : 'See ideas'} />
          </>
        )}
      </View>
      {held && <HoldSheet id={held} onClose={() => setHeld(null)} />}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  quick: { flexDirection: 'row', gap: space.s, padding: space.m, paddingBottom: space.s },
  card: { flex: 1, gap: 2, padding: space.m, borderRadius: 20, backgroundColor: color.panel },
  cardIcon: { width: 40, height: 40, borderRadius: 20, marginBottom: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface },
  count: { position: 'absolute', top: 3, end: 1, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: color.butter },
  own: { flexDirection: 'row', alignItems: 'center', gap: space.m, marginHorizontal: space.m, borderRadius: 20, backgroundColor: color.panel, paddingHorizontal: space.m, paddingVertical: space.m },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  mine: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48, paddingStart: 8, paddingEnd: 16, borderRadius: 24, backgroundColor: color.panel },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: color.surface, borderRadius: 24, paddingStart: 16, paddingEnd: 4, minHeight: 48 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: font.regular, fontSize: 17, color: color.ink, paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.s, rowGap: space.m },
  tile: { alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  dish: { width: 72, height: 72, borderRadius: 36, backgroundColor: color.dish, borderWidth: 3, borderColor: color.dish, alignItems: 'center', justifyContent: 'center' },
  dishOn: { backgroundColor: color.dishOn, borderColor: color.accent },
  tick: { position: 'absolute', end: -3, top: -3, width: 24, height: 24, borderRadius: 12, backgroundColor: color.header, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.surface },
  badge: { position: 'absolute', bottom: -7, alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 1, borderRadius: 9, backgroundColor: color.tint, borderWidth: 1, borderColor: color.amber },
  dock: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 78, backgroundColor: color.header, paddingHorizontal: space.l, paddingVertical: space.m },
}));
