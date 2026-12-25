import { useMemo, useState } from 'react';
import { ScrollView, SectionList, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp, useSuggestions } from '../data/store';
import { AddButton, Button, ChatButton, Chip, Empty, Header, Text } from '../ui/kit';
import { RecipeRow } from '../ui/RecipeRow';
import { useColor } from '../ui/scheme';
import { space } from '../ui/theme';

const filters = { all: 'All', ready: 'Ready now', quick: '20 minutes or less', exact: 'No swaps' } as const;
type Filter = keyof typeof filters;

export function Recipes() {
  const nav = useNavigation();
  const color = useColor();
  const pantry = useApp((x) => x.pantry);
  const all = useSuggestions();
  const [filter, setFilter] = useState<Filter>('all');

  const sections = useMemo(() => {
    const list = all.filter((r) =>
      filter === 'all' || (filter === 'ready' && r.missing.length === 0) || (filter === 'quick' && r.recipe.minutes <= 20) ||
      (filter === 'exact' && r.missing.length === 0 && r.swaps.length === 0));
    return [
      { title: 'Ready to cook', data: list.filter((r) => r.missing.length === 0) },
      { title: 'One to three items short', data: list.filter((r) => r.missing.length > 0) },
    ].filter((x) => x.data.length);
  }, [all, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="Cook today" action={<><ChatButton onPress={() => nav.navigate('Chat')} /><AddButton onPress={() => nav.navigate('Add')} /></>}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l, flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}>
          {(Object.keys(filters) as Filter[]).map((f) => <Chip dark key={f} label={filters[f]} on={filter === f} onPress={() => setFilter(f)} />)}
        </ScrollView>
      </Header>
      <SectionList
        sections={sections} keyExtractor={(r) => r.recipe.id} stickySectionHeadersEnabled={false} initialNumToRender={6} windowSize={7}
        contentContainerStyle={{ paddingBottom: space.xl }}
        renderItem={({ item, index, section }) => <RecipeRow item={item} big={index === 0 && section === sections[0] && item.missing.length === 0} />}
        renderSectionHeader={({ section }) => section.data[0]!.missing.length === 0 ? null : (
          <Text kind="heading" style={{ paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.s }}>{section.title}</Text>
        )}
        ListEmptyComponent={pantry.length === 0
          ? <Empty title="Start with your kitchen" text="Pick what you have at home, and dishes you can make will show up here." action={<Button label="Pick ingredients" onPress={() => nav.navigate('Home', { screen: 'Kitchen' })} />} />
          : <Empty title="No dishes match" text={filter === 'all' ? 'Add a few more ingredients, or loosen your diet and time limits in Preferences.' : 'Try another filter, or add a few more ingredients.'}
              action={filter === 'all' ? <Button label="Add ingredients" onPress={() => nav.navigate('Home', { screen: 'Kitchen' })} /> : <Button label="Show all dishes" onPress={() => setFilter('all')} />} />}
      />
    </View>
  );
}
