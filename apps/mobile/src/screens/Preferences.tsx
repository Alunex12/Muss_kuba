import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import type { Cuisine } from '@musskuba/core';
import app from '../../app.json';
import { openSoundSettings, testAlarm, type Ring } from '../data/alarm';
import { useApp } from '../data/store';
import { DietChips, NeverUse } from '../ui/Avoid';
import { Button, Chip, Header, Muted, Stepper, Text } from '../ui/kit';
import { makeStyles, useColor, type ThemeChoice } from '../ui/scheme';
import { SteakChoice } from '../ui/SteakChoice';
import { page, space } from '../ui/theme';
import type { Lang } from '../i18n/tr';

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

/** Each one in its own words, so it can be found by someone who can't read the others. */
const languages: ['system' | Lang, string][] = [['system', 'Same as phone'], ['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']];

export function Preferences() {
  const color = useColor();
  const s = useStyles();
  const { theme, language, calories, macros } = useApp();
  const { engine, prefs, setPrefs } = useApp();
  const off = prefs.avoidGroups ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <Header title="Preferences" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, padding: space.l, gap: space.xl, paddingBottom: 48 }}>
        <Group title="Language" text="Dish names, ingredients and screens. Recipe steps and the helper stay in English for now.">
          {languages.map(([id, label]) => <Chip key={id} label={label} on={language === id} onPress={() => useApp.setState({ language: id })} />)}
        </Group>

        <Group title="Theme">
          {themes.map(([id, label]) => <Chip key={id} label={label} on={theme === id} onPress={() => useApp.setState({ theme: id })} />)}
        </Group>

        <Group title="What you eat" text="Dishes adapt with swaps where they can, and disappear where they can’t.">
          <DietChips />
          {(prefs.diets.length > 0 || off.length > 0) && (
            <Text kind="small" tint={color.muted}>
              This filters by ingredient type, not by brand. Check labels for allergens and traces.{prefs.diets.includes('halal') ? ' Meat still needs to come from a halal source.' : ''}
            </Text>
          )}
        </Group>

        <Group title="Never use" text="Allergies, or things you just don’t like.">
          <NeverUse />
        </Group>

        <Group title="Cooking for">
          <Stepper value={prefs.servings} onChange={(servings) => setPrefs({ servings })} unit={['person', 'people']} />
        </Group>

        {engine.allowed('steak', prefs) && <Group title="How you like your steak" text="Steak dishes use it for their times and temperatures."><SteakChoice /></Group>}

        <Group title="Longest cooking time">
          {times.map(([n, label]) => <Chip key={label} label={label} on={prefs.maxMinutes === n} onPress={() => setPrefs({ maxMinutes: n })} />)}
        </Group>

        <Group title="Favorite cuisines" text="These move up in your list.">
          {cuisines.map((c) => <Chip multi key={c} label={c} on={prefs.cuisines.includes(c)} onPress={() => setPrefs({ cuisines: flip(prefs.cuisines, c) })} />)}
        </Group>

        <Group title="Always at home" text="Counted as in stock, so you never have to pick them.">
          {staples.map((id) => <Chip multi key={id} label={engine.ingredient(id).name} on={prefs.staples.includes(id)} onPress={() => setPrefs({ staples: flip(prefs.staples, id) })} />)}
        </Group>
        <Group title="Calories" text="Shown for ingredients and dishes. They are averages.">
          <Chip label="Show" on={calories} onPress={() => useApp.setState({ calories: true })} />
          <Chip label="Hide" on={!calories} onPress={() => useApp.setState({ calories: false })} />
        </Group>
        <Group title="Protein, carbs and fat" text="Shown for each ingredient and each dish. They are averages.">
          <Chip label="Show" on={macros} onPress={() => useApp.setState({ macros: true })} />
          <Chip label="Hide" on={!macros} onPress={() => useApp.setState({ macros: false })} />
        </Group>
        <Group title="Turn and stir reminders" text="A short sound while a timer runs, when it’s time to stir or turn.">
          <Chip label="On" on={prefs.reminders !== false} onPress={() => setPrefs({ reminders: true })} />
          <Chip label="Off" on={prefs.reminders === false} onPress={() => setPrefs({ reminders: false })} />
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
}));
