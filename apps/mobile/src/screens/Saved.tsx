import { useMemo } from 'react';
import { SectionList, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../data/store';
import { AddButton, Button, Empty, Header, Text } from '../ui/kit';
import { RecipeRow } from '../ui/RecipeRow';
import { useColor } from '../ui/scheme';
import { page, space } from '../ui/theme';

export function Saved() {
  const nav = useNavigation();
  const color = useColor();
  const { engine, favorites, own, pantry, prefs } = useApp();
  const sections = useMemo(() => {
    const list = (ids: string[]) => [...ids].reverse().flatMap((id) => {
      const recipe = engine.recipe(id);
      return recipe ? [engine.resolve(recipe, pantry, prefs, { servings: prefs.servings })] : [];
    });
    const mine = own.map((o) => o.recipe.id);
    return [
      { title: 'Added by you', data: list(mine) },
      { title: 'Saved', data: list(favorites.filter((id) => !mine.includes(id))) },
    ].filter((x) => x.data.length);
  }, [engine, favorites, own, pantry, prefs]);

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="Your dishes" action={<AddButton onPress={() => nav.navigate('Add')} />} />
      <SectionList sections={sections} keyExtractor={(r) => r.recipe.id} stickySectionHeadersEnabled={false} contentContainerStyle={{ ...page, paddingBottom: space.xl }}
        renderItem={({ item }) => <RecipeRow item={item} />}
        renderSectionHeader={({ section }) => <Text kind="heading" style={{ paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: space.xs }}>{section.title}</Text>}
        ListEmptyComponent={<Empty title="Nothing here yet" text="Add a recipe of your own, or tap the heart on a dish to keep it. You’ll see at a glance whether you can cook it today."
          action={<Button label="Browse dishes" onPress={() => nav.navigate('Home', { screen: 'Recipes' })} />} />} />
    </View>
  );
}
