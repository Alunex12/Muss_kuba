import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { dishStatus, type ResolvedRecipe } from '@musskuba/core';
import { facts, useApp } from '../data/store';
import { Plate } from './art';
import { Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { useFontScale } from './system';
import { font, space } from './theme';
import { tr } from '../i18n/tr';

/** The line under a dish, with its color. */
export function useStatus(r: ResolvedRecipe): { text: string; tint: string } {
  const color = useColor();
  const engine = useApp((x) => x.engine);
  const { kind, text } = dishStatus(r, engine);
  return { text, tint: kind === 'ready' ? color.leaf : kind === 'swapped' ? color.accent : kind === 'missing' ? color.amber : color.tomato };
}

export const RecipeRow = memo(function RecipeRow({ item, big = false, why = '' }: { item: ResolvedRecipe; big?: boolean; /** Why it is suggested, in one line. */ why?: string }) {
  const nav = useNavigation();
  const color = useColor();
  const s = useStyles();
  const status = useStatus(item);
  const large = useFontScale() > 1.5;
  const { recipe } = item;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(`${recipe.title}, ${recipe.minutes} minutes. ${status.text}${why ? `. ${why}` : ''}`)}
      onPress={() => nav.navigate('Recipe', { id: recipe.id })} style={({ pressed }) => [big ? s.big : s.row, large && !big && { flexDirection: 'column', alignItems: 'flex-start', gap: space.s }, pressed && { opacity: 0.75 }]}>
      <Plate recipe={recipe} lines={item.lines} size={big ? 210 : 96} />
      <View style={big ? { alignSelf: 'stretch', gap: 2 } : large ? { alignSelf: 'stretch', gap: 2 } : { flex: 1, minWidth: 0, gap: 2 }}>
        <Text kind={big ? 'title' : 'strong'} style={big ? { fontSize: 28, lineHeight: 32 } : undefined}>{recipe.title}</Text>
        <Text kind="small" tint={big ? color.ink : color.muted}>{facts(recipe)}</Text>
        <Text kind="small" tint={big && status.tint === color.leaf ? color.ink : status.tint} style={{ fontFamily: font.bold, fontSize: 15 }}>{status.text}</Text>
        {why !== '' && <Text kind="small" tint={big ? color.ink : color.muted}>{why}</Text>}
      </View>
    </Pressable>
  );
});

const useStyles = makeStyles((color) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l, paddingHorizontal: space.l, paddingVertical: space.m },
  big: { alignItems: 'center', gap: space.l, padding: space.l, backgroundColor: color.band },
}));
