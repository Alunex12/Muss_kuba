import { useMemo, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { allergenGroups, excludedTraits, searchAvoidable, type Cuisine, type Diet } from '@musskuba/core';
import app from '../../app.json';
import { openSoundSettings, testAlarm, type Ring } from '../data/alarm';
import { useApp } from '../data/store';
import { Button, Chip, Header, Muted, Stepper, Text } from '../ui/kit';
import { makeStyles, useColor, type ThemeChoice } from '../ui/scheme';
import { font, page, space } from '../ui/theme';

const diets: [Diet, string][] = [
  ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['halal', 'Halal'], ['gluten-free', 'No gluten'], ['dairy-free', 'No dairy'], ['nut-free', 'No nuts'], ['shellfish-free', 'No shellfish'], ['sesame-free', 'No sesame'],
];
const cuisines: Cuisine[] = ['Italian', 'Middle Eastern', 'Indian', 'East Asian', 'Mexican', 'French', 'Greek', 'American'];
const times: [number | null, string][] = [[null, 'Any'], [15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min']];
const staples = ['salt', 'pepper', 'oil', 'butter', 'garlic', 'onion', 'flour', 'sugar', 'stock', 'vinegar'];

const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

function Group({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  const s = useStyles();
  return (
  <View style={{ gap: space.m }}>
    <View><Text kind="heading">{title}</Text>{text && <Muted kind="small">{text}</Muted>}</View>
    <View style={s.wrap}>{children}</View>
  </View>
);
}

const themes: [ThemeChoice, string][] = [['system', 'Same as phone'], ['light', 'Light'], ['dark', 'Dark']];

export function Preferences() {
  const color = useColor();
  const s = useStyles();
  const theme = useApp((x) => x.theme);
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
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="Preferences" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, padding: space.l, gap: space.xl, paddingBottom: 48 }}>
        <Group title="Theme">
          {themes.map(([id, label]) => <Chip key={id} label={label} on={theme === id} onPress={() => useApp.setState({ theme: id })} />)}
        </Group>

        <Group title="What you eat" text="Dishes adapt with swaps where they can, and disappear where they can’t.">
          {diets.map(([id, label]) => <Chip multi key={id} label={label} on={prefs.diets.includes(id)} onPress={() => setPrefs({ diets: flip(prefs.diets, id) })} />)}
          {(prefs.diets.length > 0 || off.length > 0) && (
            <Text kind="small" tint={color.muted}>
              This filters by ingredient type, not by brand. Check labels for allergens and traces.{prefs.diets.includes('halal') ? ' Meat still needs to come from a halal source.' : ''}
            </Text>
          )}
        </Group>

        <Group title="Never use" text="Allergies, or things you just don’t like.">
          {allergenGroups.filter((g) => off.includes(g.id)).map((g) => <Chip multi key={g.id} on label={`All ${g.name.toLowerCase()}`} onPress={() => setPrefs({ avoidGroups: flip(off, g.id) })} />)}
          {prefs.avoid.map((id) => <Chip multi key={id} on label={engine.ingredient(id).name} onPress={() => setPrefs({ avoid: flip(prefs.avoid, id) })} />)}
          <TextInput value={query} onChangeText={setQuery} placeholder="Like fish, nuts or onions" placeholderTextColor={color.muted} accessibilityLabel="Ingredient to avoid" autoCorrect={false} style={s.input} />
          {groups.map((g) => <Chip multi key={g.id} label={`All ${g.name.toLowerCase()}`} on={false} onPress={() => { setPrefs({ avoidGroups: [...off, g.id] }); setQuery(''); }} />)}
          {matches.map((i) => <Chip multi key={i.id} label={i.name} on={false} onPress={() => { avoid(i.id); setQuery(''); }} />)}
          {q.length > 1 && !nothing && groups.length + matches.length === 0 && <Text kind="small" tint={color.muted}>That’s already left out.</Text>}
          {q.length > 1 && nothing && <Text kind="small" tint={color.muted}>No match. Try a simpler word.</Text>}
        </Group>

        <Group title="Cooking for">
          <Stepper value={prefs.servings} onChange={(servings) => setPrefs({ servings })} unit={['person', 'people']} />
        </Group>

        <Group title="Longest cooking time">
          {times.map(([n, label]) => <Chip key={label} label={label} on={prefs.maxMinutes === n} onPress={() => setPrefs({ maxMinutes: n })} />)}
        </Group>

        <Group title="Favorite cuisines" text="These move up in your list.">
          {cuisines.map((c) => <Chip multi key={c} label={c} on={prefs.cuisines.includes(c)} onPress={() => setPrefs({ cuisines: flip(prefs.cuisines, c) })} />)}
        </Group>

        <Group title="Always at home" text="Counted as in stock, so you never have to pick them.">
          {staples.map((id) => <Chip multi key={id} label={engine.ingredient(id).name} on={prefs.staples.includes(id)} onPress={() => setPrefs({ staples: flip(prefs.staples, id) })} />)}
        </Group>
        <TimerSound />

        <Muted kind="small">Muss Kuba {app.expo.version}</Muted>
      </ScrollView>
    </View>
  );
}

const heard: Record<Ring, string> = {
  yes: 'Lock your phone now. It rings in 10 seconds.', late: 'Lock your phone now. It rings in about 10 seconds. Allow “Alarms & reminders” for exact times.',
  muted: 'Android has the timer sound switched off. Open Sound settings and allow it.', no: 'Notifications are off for Muss Kuba. Allow them in your phone’s settings.', ask: 'Allow notifications first, then test again.', preview: 'That’s the sound. On a phone, it also rings when the phone is locked.',
};
function TimerSound() {
  const [result, setResult] = useState<Ring | null>(null);
  return (
    <Group title="Timer sound" text="With the phone locked, timers use the alarm volume.">
      <Button tone="plain" icon="timer" label="Test the sound" onPress={() => { testAlarm().then(setResult, () => setResult('no')); }} />
      {Platform.OS === 'android' && <Button tone="plain" label="Sound settings" onPress={openSoundSettings} />}
      {result && <Text accessibilityLiveRegion="polite" style={{ width: '100%' }}>{heard[result]}</Text>}
    </Group>
  );
}

const useStyles = makeStyles((color) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  input: { width: '100%', minHeight: 48, borderRadius: 24, borderWidth: 2, borderColor: color.outline, paddingHorizontal: 16, fontFamily: font.regular, fontSize: 17, color: color.ink },
}));
