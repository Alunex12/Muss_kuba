import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { joinWords, type ResolvedRecipe } from '@musskuba/core';
import { facts, useApp } from '../data/store';
import { Plate } from './art';
import { Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { font, space } from './theme';

/** One line that answers "can I make this?" */
export function useStatus(r: ResolvedRecipe): { text: string; tint: string } {
  const color = useColor();
  const engine = useApp((x) => x.engine);
  const many = (id: string) => engine.ingredient(id).many;
  if (r.blocked) return { text: 'Doesn’t fit your preferences', tint: color.tomato };
  if (r.missing.length) return { text: `Needs ${joinWords(r.missing.flatMap((l) => l.amounts.map((a) => many(a.id))))}`, tint: color.tomato };
  if (r.swaps.length) {
    const [first, ...rest] = r.swaps;
    const swap = `${joinWords(first!.amounts.map((a) => many(a.id)))} instead of ${many(first!.line.id)}`;
    return { text: `Use ${swap}${rest.length ? `, plus ${rest.length} more ${rest.length === 1 ? 'swap' : 'swaps'}` : ''}`, tint: color.accent };
  }
  return { text: 'You have everything', tint: color.leaf };
}

export const RecipeRow = memo(function RecipeRow({ item, big = false }: { item: ResolvedRecipe; big?: boolean }) {
  const nav = useNavigation();
  const color = useColor();
  const s = useStyles();
  const status = useStatus(item);
  const { recipe } = item;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${recipe.title}, ${recipe.minutes} minutes. ${status.text}`}
      onPress={() => nav.navigate('Recipe', { id: recipe.id })} style={({ pressed }) => [big ? s.big : s.row, pressed && { opacity: 0.75 }]}>
      <Plate recipe={recipe} lines={item.lines} size={big ? 210 : 96} />
      <View style={big ? { alignSelf: 'stretch', gap: 2 } : { flex: 1, minWidth: 0, gap: 2 }}>
        <Text kind={big ? 'title' : 'strong'} style={big ? { fontSize: 28, lineHeight: 32 } : undefined}>{recipe.title}</Text>
        <Text kind="small" tint={big ? color.ink : color.muted}>{facts(recipe)}</Text>
        <Text kind="small" tint={big && status.tint === color.leaf ? color.ink : status.tint} style={{ fontFamily: font.bold, fontSize: 15 }}>{status.text}</Text>
      </View>
    </Pressable>
  );
});

const useStyles = makeStyles((color) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l, paddingHorizontal: space.l, paddingVertical: space.m },
  big: { alignItems: 'center', gap: space.l, padding: space.l, backgroundColor: color.band },
}));
