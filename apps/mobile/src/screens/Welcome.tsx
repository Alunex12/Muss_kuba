import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../data/store';
import { DietChips, NeverUse } from '../ui/Avoid';
import { Button, Text } from '../ui/kit';
import { useColor } from '../ui/scheme';
import { useFontScale } from '../ui/system';
import { page, space } from '../ui/theme';
import { columnsFor, Tile } from './Kitchen';

/** What most kitchens have. Ones that don't fit what someone just said are left out. */
const starters = ['egg', 'milk', 'butter', 'cheddar', 'yogurt', 'onion', 'garlic', 'tomato', 'potato', 'carrot', 'lemon', 'chicken', 'beef', 'tuna', 'rice', 'pasta', 'bread', 'flour', 'sugar', 'canned_tomatoes', 'chickpeas', 'soy_sauce', 'cumin', 'paprika'];

/** Shown once, to people who have never opened the app: one question, then a quick start for the kitchen. */
export function Welcome() {
  const color = useColor();
  const insets = useSafeAreaInsets();
  const scale = useFontScale();
  const { engine, prefs, pantry, toggle, addToPantry } = useApp();
  const [step, setStep] = useState(0);
  const [wide, setWide] = useState(393);
  const done = () => useApp.setState({ welcome: false });
  const items = starters.map((id) => engine.ingredient(id)).filter((i) => engine.allowed(i.id, prefs) && !prefs.staples.includes(i.id));
  const picked = items.filter((i) => pantry.includes(i.id)).length;
  const chose = prefs.diets.length + prefs.avoid.length + (prefs.avoidGroups?.length ?? 0) > 0;

  return (
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ flex: 1, backgroundColor: color.surface }}>
      <View style={{ backgroundColor: color.header, paddingTop: insets.top + space.l, paddingHorizontal: space.l, paddingBottom: space.l }}>
        <View style={page}>
          <Text kind="title" tint={color.onHeader}>{step === 0 ? 'Anything you can’t eat?' : 'What’s at home?'}</Text>
          <Text tint={color.onHeader}>{step === 0 ? 'Dishes will leave it out or swap it. You can change this in Preferences.' : 'Tap what you have. You can add the rest later in Kitchen.'}</Text>
        </View>
      </View>
      <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, paddingVertical: space.l, gap: space.l }}>
        {step === 0 ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, paddingHorizontal: space.l }}><DietChips /></View>
            <View style={{ gap: space.m, paddingHorizontal: space.l }}>
              <Text kind="heading">Never use</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}><NeverUse /></View>
              {chose && <Text kind="small" tint={color.muted}>This filters by ingredient, not by brand. Always check labels for allergens and traces.</Text>}
            </View>
          </>
        ) : (
          <>
            <Button tone="plain" label="I have all of these" disabled={picked === items.length} onPress={() => addToPantry(items.map((i) => i.id))} style={{ alignSelf: 'flex-start', marginHorizontal: space.l }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.s, rowGap: space.m }}>
              {items.map((i) => <Tile key={i.id} item={i} on={pantry.includes(i.id)} onPress={(id) => toggle(id)} width={`${100 / columnsFor(Math.min(wide, 640) - 2 * space.s, scale)}%`} />)}
            </View>
          </>
        )}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: color.line, padding: space.l, paddingBottom: Math.max(insets.bottom, space.m) }}>
        <View style={{ ...page, flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
          <Button tone="plain" label="Skip" onPress={() => (step === 0 ? setStep(1) : done())} />
          <Button style={{ flexGrow: 1 }} label={step === 0 ? 'Next' : picked ? `Start with ${picked} ${picked === 1 ? 'ingredient' : 'ingredients'}` : 'Start'} onPress={() => (step === 0 ? setStep(1) : done())} />
        </View>
      </View>
    </View>
  );
}
