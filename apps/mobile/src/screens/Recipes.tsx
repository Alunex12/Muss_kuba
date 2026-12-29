import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { searchRecipes, whyDish } from '@musskuba/core';
import { running } from '../data/session';
import { useApp, useSuggestions, useUrgent } from '../data/store';
import { Glyph } from '../ui/art';
import { useNow } from '../ui/Bell';
import { AddButton, Button, ChatButton, Chip, Empty, Header, IconButton, Text, Input } from '../ui/kit';
import { RecipeRow } from '../ui/RecipeRow';
import { useColor } from '../ui/scheme';
import { font, page, space } from '../ui/theme';
import { tr } from '../i18n/tr';

const filters = { all: 'All', ready: 'Ready now', quick: '20 minutes or less', exact: 'No swaps' } as const;
type Filter = keyof typeof filters;

export function Recipes() {
  const nav = useNavigation();
  const color = useColor();
  const pantry = useApp((x) => x.pantry);
  const all = useSuggestions();
  const urgent = useUrgent();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const typed = useDeferredValue(query.trim());
  const { engine, prefs } = useApp();
  const search = useMemo(() => (typed ? searchRecipes(typed, engine, pantry, prefs, (r) => tr(r.title)) : null), [typed, engine, pantry, prefs]);
  const hidden = search?.hidden ? `${search.hidden === 1 ? 'One dish is' : `${search.hidden} dishes are`} left out because of your preferences.` : '';

  /** Every dish that fits this person, by name, however much is missing. */
  const everything = useMemo(() => engine.catalog.recipes.map((recipe) => engine.resolve(recipe, pantry, prefs, { servings: prefs.servings })).filter((r) => !r.blocked).sort((a, b) => tr(a.recipe.title).localeCompare(tr(b.recipe.title))), [engine, pantry, prefs]);

  const sections = useMemo(() => {
    if (search) return search.found.length ? [{ title: `${search.found.length} ${search.found.length === 1 ? 'dish' : 'dishes'}`, data: search.found as typeof all }] : [];
    const list = all.filter((r) =>
      filter === 'all' || (filter === 'ready' && r.missing.length === 0) || (filter === 'quick' && r.recipe.minutes <= 20) ||
      (filter === 'exact' && r.missing.length === 0 && r.swaps.length === 0));
    return [
      { title: 'Ready to cook', data: list.filter((r) => r.missing.length === 0) },
      { title: 'One to three items short', data: list.filter((r) => r.missing.length > 0) },
      { title: 'All dishes', data: filter === 'ready' || filter === 'exact' ? [] : everything.filter((r) => !list.some((x) => x.recipe.id === r.recipe.id) && (filter === 'all' || r.recipe.minutes <= 20)) as typeof all },
    ].filter((x) => x.data.length);
  }, [all, filter, search, everything]);

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="Cook today" action={<><ChatButton onPress={() => nav.navigate('Chat')} /><AddButton onPress={() => nav.navigate('Add')} /></>}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48, borderRadius: 24, paddingStart: 16, backgroundColor: color.surface }}>
          <Glyph name="search" size={20} tint={color.muted} />
          <Input value={query} onChangeText={setQuery} placeholder={tr('Find a dish, ingredient or cuisine')} placeholderTextColor={color.muted} accessibilityLabel={tr('Find a dish, ingredient or cuisine')} autoCorrect={false} returnKeyType="search"
            style={{ flex: 1, minWidth: 0, minHeight: 48, fontFamily: font.regular, fontSize: 17, color: color.ink }} />
          {query !== '' && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
        </View>
        {query === '' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l, flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}>
            {(Object.keys(filters) as Filter[]).map((f) => <Chip dark key={f} label={filters[f]} on={filter === f} onPress={() => setFilter(f)} />)}
          </ScrollView>
        )}
      </Header>
      {query === '' && <Resume />}
      <SectionList
        sections={sections} keyExtractor={(r) => r.recipe.id} stickySectionHeadersEnabled={false} initialNumToRender={6} windowSize={7}
        keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, paddingBottom: space.xl }}
        renderItem={({ item, index, section }) => <RecipeRow item={item} big={index === 0 && section.title === 'Ready to cook'}
          why={search || section.title === 'All dishes' ? '' : whyDish(item, engine, pantry, prefs.staples, urgent)} />}
        renderSectionHeader={({ section }) => section.title === 'Ready to cook' ? null : (
          <Text kind="heading" style={{ paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.s }}>{section.title}</Text>
        )}
        ListHeaderComponent={!search && pantry.length === 0 ? <Empty title="Start with your kitchen" text="Pick what you have at home, and dishes you can make will show up first." action={<Button label="Pick ingredients" onPress={() => nav.navigate('Home', { screen: 'Kitchen' })} />} /> : undefined}
        ListFooterComponent={search && search.found.length > 0 && hidden ? <Text kind="small" tint={color.muted} style={{ padding: space.l }}>{hidden}</Text> : undefined}
        ListEmptyComponent={search
          ? <Empty title={`No dish found for “${typed}”`} text={hidden || 'Try another word, or add the recipe yourself.'} action={<Button label="Add a recipe" onPress={() => nav.navigate('Add')} />} />
          : <Empty title="No dishes match" text={filter === 'all' ? 'Add a few more ingredients, or loosen your diet and time limits in Preferences.' : 'Try another filter, or add a few more ingredients.'}
              action={filter === 'all' ? <Button label="Add ingredients" onPress={() => nav.navigate('Home', { screen: 'Kitchen' })} /> : <Button label="Show all dishes" onPress={() => setFilter('all')} />} />}
      />
    </View>
  );
}

/** Back to the dish left halfway, at the same step. */
function Resume() {
  const nav = useNavigation();
  const color = useColor();
  const { cooking, setCooking, engine } = useApp();
  const recipe = cooking && engine.recipe(cooking.recipeId);
  const now = useNow(!!cooking?.timers.length);
  if (!recipe) return null;
  const timers = running(cooking, now).length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: color.panel, paddingEnd: space.s }}>
      <Pressable accessibilityRole="button" onPress={() => nav.navigate('Cook')} style={({ pressed }) => [{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64, paddingStart: space.l, paddingVertical: space.m }, pressed && { opacity: 0.75 }]}>
        <Glyph name={timers ? 'timer' : 'next'} size={22} tint={color.accent} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text kind="strong" tint={color.accent}>Resume cooking</Text>
          <Text kind="small">{recipe.title}, step {cooking.step + 1} of {recipe.steps.length}{timers ? `, ${timers === 1 ? 'a timer is' : `${timers} timers are`} running` : ''}</Text>
        </View>
      </Pressable>
      {timers === 0 && <IconButton icon="close" label="Forget this dish" onPress={() => setCooking(null)} />}
    </View>
  );
}
