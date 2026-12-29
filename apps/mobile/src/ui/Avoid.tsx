import { useMemo, useState } from 'react';
import { allergenGroups, excludedTraits, searchAvoidable, type Diet } from '@musskuba/core';
import { useApp } from '../data/store';
import { Chip, Text, Input } from './kit';
import { makeStyles, useColor } from './scheme';
import { font } from './theme';
import { tr } from '../i18n/tr';

const diets: [Diet, string][] = [
  ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['halal', 'Halal'], ['gluten-free', 'No gluten'], ['dairy-free', 'No dairy'], ['nut-free', 'No nuts'], ['shellfish-free', 'No shellfish'], ['sesame-free', 'No sesame'],
];
const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** The diet chips. Used in Preferences and on the first launch. */
export function DietChips() {
  const { prefs, setPrefs } = useApp();
  return <>{diets.map(([id, label]) => <Chip multi key={id} label={label} on={prefs.diets.includes(id)} onPress={() => setPrefs({ diets: flip(prefs.diets, id) })} />)}</>;
}

/** What someone never eats, and the search to add to it. Used in Preferences and on the first launch. */
export function NeverUse() {
  const color = useColor();
  const s = useStyles();
  const { engine, prefs, setPrefs, avoid } = useApp();
  const [query, setQuery] = useState('');
  const q = query.trim();
  const found = useMemo(() => searchAvoidable(q, engine.catalog.ingredients), [q, engine]);
  const off = prefs.avoidGroups ?? [];
  const out = excludedTraits(prefs);
  const groups = found.groups.filter((g) => !off.includes(g.id));
  const matches = found.ingredients.filter((i) => !prefs.avoid.includes(i.id) && !i.traits.some((t) => out.has(t)));
  const nothing = found.groups.length + found.ingredients.length === 0;
  return (
    <>
      {allergenGroups.filter((g) => off.includes(g.id)).map((g) => <Chip multi key={g.id} on label={`All ${g.name.toLowerCase()}`} onPress={() => setPrefs({ avoidGroups: flip(off, g.id) })} />)}
      {prefs.avoid.map((id) => <Chip multi key={id} on label={engine.ingredient(id).name} onPress={() => setPrefs({ avoid: flip(prefs.avoid, id) })} />)}
      <Input value={query} onChangeText={setQuery} placeholder={tr('Like fish, nuts or onions')} placeholderTextColor={color.muted} accessibilityLabel={tr('Ingredient to avoid')} autoCorrect={false} style={s.input} />
      {groups.map((g) => <Chip multi key={g.id} label={`All ${g.name.toLowerCase()}`} on={false} onPress={() => { setPrefs({ avoidGroups: [...off, g.id] }); setQuery(''); }} />)}
      {matches.map((i) => <Chip multi key={i.id} label={i.name} on={false} onPress={() => { avoid(i.id); setQuery(''); }} />)}
      {q.length > 1 && !nothing && groups.length + matches.length === 0 && <Text kind="small" tint={color.muted}>That’s already left out.</Text>}
      {q.length > 1 && nothing && <Text kind="small" tint={color.muted}>No match. Try a simpler word.</Text>}
    </>
  );
}

const useStyles = makeStyles((color) => ({
  input: { width: '100%', minHeight: 48, borderRadius: 24, borderWidth: 2, borderColor: color.outline, paddingHorizontal: 16, fontFamily: font.regular, fontSize: 17, color: color.ink },
}));
