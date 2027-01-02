import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMacros, amountFor, formatAmount, isBaking, joinWords, kcalIn, kcalOf, macrosIn, macrosOf, macroText, roundKcal, tidyVideo, whyBlocked, type Amount, type Overrides, type ResolvedLine } from '@musskuba/core';
import { deleteFromCloud } from '../data/cloud';
import { useApp } from '../data/store';
import type { Stack } from '../nav';
import { running } from '../data/session';
import { Ask } from '../ui/Ask';
import { Food, Glyph, Plate } from '../ui/art';
import { Button, Empty, IconButton, Stepper, Text } from '../ui/kit';
import { host, link } from '../ui/link';
import { makeStyles, useColor } from '../ui/scheme';
import { SteakChoice } from '../ui/SteakChoice';
import { useFontScale } from '../ui/system';
import { TranslateCard, useTranslation } from '../ui/Translate';
import { font, page, space } from '../ui/theme';
import { RecipeVideo } from '../ui/Video';
import { language, own, tr } from '../i18n/tr';

const closeness = (n: number) => (n >= 0.8 ? 'Very close' : n >= 0.65 ? 'Close' : 'Tastes different');

export function RecipeScreen({ route, navigation }: NativeStackScreenProps<Stack, 'Recipe'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, pantry, prefs, favorites, toggleFavorite, addToPantry, removeOwn, cooking, startCooking, addMissing, shopping, calories, macros } = useApp();
  const recipe = engine.recipe(route.params.id);
  const [servings, setServings] = useState(prefs.servings);
  const [overrides, setOverrides] = useState<Overrides>({});
  const [removing, setRemoving] = useState(false);
  const large = useFontScale() > 1.4;
  // The plate fits between the buttons, unless the screen is small.
  const narrow = useWindowDimensions().width < 360;
  const [replacing, setReplacing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const dish = useMemo(() => recipe && engine.resolve(recipe, pantry, prefs, { servings, overrides }), [engine, recipe, pantry, prefs, servings, overrides]);
  const video = useMemo(() => tidyVideo(recipe?.video), [recipe]);
  const steps = useMemo(() => (dish ? engine.steps(dish, prefs.steak) : []), [engine, dish, prefs.steak]);
  const reading = useTranslation(recipe, dish, steps);
  if (!recipe || !dish) return <Empty title="This dish is gone" text="It was removed from the recipe list." action={<Button label="Go back" onPress={() => navigation.goBack()} />} />;

  const saved = favorites.includes(recipe.id);
  const open = dish.lines.find((l) => l.line.id === openId);
  const say = (a: Amount) => `${formatAmount(a)} ${reading.name(a)}${a.qty ? '' : ', to taste'}`.trim();
  const unsure = engine.unsure(dish, prefs).map((i) => i.many);
  const many = (id: string) => engine.ingredient(id).many;
  const energy = calories && !dish.blocked ? kcalOf(dish, engine) : null;
  const serving = macros && !dish.blocked ? macrosOf(dish, engine) : null;
  const grams = (list: Amount[]) => { const all = list.map((a) => (a.qty ? macrosIn(engine.ingredient(a.id), a) : null)); const sum = all.length && all.every((m) => m !== null) ? addMacros(all) : null; return macros && sum && sum.protein + sum.carbs + sum.fat >= 1 ? macroText(sum) : ''; };
  /** Calories of one line, for the whole amount. */
  const kcal = (list: Amount[]) => { const all = list.map((a) => (a.qty ? kcalIn(engine.ingredient(a.id), a) : null)); return calories && all.length && all.every((n) => n !== null) ? `${roundKcal(all.reduce<number>((n, x) => n + x!, 0))} kcal` : ''; };
  // By part when the recipe has parts. An ingredient in two of them can be swapped or ticked where it comes first.
  const seen = new Set<string>();
  const inPart = (name: string, ids: { id: string; share?: number }[]) => ({ name, lines: ids.flatMap(({ id, share }) => {
    const l = dish.lines.find((x) => x.line.id === id);
    const first = !seen.has(id);
    seen.add(id);
    return l ? [{ l, first, ...(share === undefined ? {} : { share }) }] : [];
  }) });
  const parts = (recipe.parts ?? []).map((p) => inPart(p.name, p.lines));
  const rest = inPart('', dish.lines.filter((l) => !seen.has(l.line.id)).map((l) => ({ id: l.line.id })));
  if (rest.lines.length) parts.unshift(rest);
  const need = dish.missing.flatMap((l) => l.amounts);
  // Another number of servings or another swap needs other amounts, so the button comes back.
  const listed = need.every((a) => shopping.some((x) => x.id === a.id && x.from.some((f) => f.recipeId === recipe.id && f.amounts.some((b) => b.unit === a.unit && Math.abs(b.qty - a.qty) < 0.01))));
  const resuming = cooking?.recipeId === recipe.id ? cooking : null;
  const cook = () => { setReplacing(false); startCooking(recipe.id, servings, overrides); navigation.navigate('Cook'); };
  // Starting over, or starting another dish, would silence timers that are still running.
  const start = () => (running(cooking, Date.now()).length ? setReplacing(true) : cook());

  const why = (l: ResolvedLine): string | null => {
    const original = many(l.line.id);
    if (l.status === 'left-out') return `Optional. Leave it out.`;
    if (l.status === 'missing') return l.sub ? `Not in your kitchen. Replaces ${original}.` : 'Not in your kitchen';
    if (l.status === 'swapped') return l.reason === 'diet' ? `Replaces ${original}, which you don’t eat` : `Instead of ${original}`;
    return null;
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }}>
        <View style={[s.hero, { paddingTop: insets.top + space.m }]}>
          <View style={s.bar}>
            <IconButton icon="back" label="Back" onPress={() => navigation.goBack()} style={s.round} />
            <View style={{ flexDirection: 'row', gap: space.s }}>
            <IconButton icon="chat" label="Ask about this dish" onPress={() => navigation.navigate('Chat', { recipeId: recipe.id, servings })} style={s.round} />
            <IconButton icon="heart" label={saved ? 'Remove from saved' : 'Save this dish'} filled={saved} tint={saved ? color.accent : color.ink} onPress={() => toggleFavorite(recipe.id)} style={s.round} />
            </View>
          </View>
          <View style={{ marginTop: narrow ? 0 : -44 }}><Plate recipe={recipe} lines={dish.lines} size={210} /></View>
        </View>

        <View style={page}>
        <View style={{ padding: space.l, gap: space.s }}>
          <Text kind="title" raw={!!reading.lang}>{reading.title}</Text>
          {recipe.blurb !== '' && language() === 'en' && !reading.lang && <Text tint={color.muted}>{recipe.blurb}</Text>}
          <View style={s.facts}>
            <View style={s.fact}><Glyph name="timer" size={18} tint={color.accent} /><Text kind="small" style={s.factText}>{`${recipe.minutes} ${recipe.minutes === 1 ? 'minute' : 'minutes'}`}</Text></View>
            {recipe.cuisine !== 'Other' && <View style={s.fact}><Text kind="small" style={s.factText}>{recipe.cuisine}</Text></View>}
            {recipe.meals?.map((m) => <View key={m} style={s.fact}><Text kind="small" style={s.factText}>{m}</Text></View>)}
          </View>
          {energy && <Text tint={color.muted}>{`About ${roundKcal(energy.perServing)} calories a serving${energy.unknown.length ? `, without ${joinWords(energy.unknown.map((i) => i.many))}` : ''}`}</Text>}
          {serving && <Text tint={color.muted} style={{ marginTop: -4 }}>{macroText(serving)}</Text>}
          {recipe.estimated && <Text kind="small" style={s.note}>A best guess from a photo, not the original recipe. Check amounts, and don’t rely on it for allergies.</Text>}
          {recipe.custom && (
            <View style={{ gap: space.s, alignItems: 'flex-start' }}>
              {recipe.source && <Text kind="small" tint={color.accent} numberOfLines={1} accessibilityRole="link" style={s.linkText} {...link(recipe.source)}>Original recipe at {host(recipe.source)}</Text>}
              {removing ? (
                <View style={s.actions}>
                  <Text kind="strong">Delete this recipe?</Text>
                  <Button tone="danger" label="Delete" onPress={() => { navigation.goBack(); removeOwn(recipe.id); deleteFromCloud(recipe.id); }} />
                  <Button tone="plain" label="Keep" onPress={() => setRemoving(false)} />
                </View>
              ) : (
                <View style={s.actions}>
                  <Button tone="plain" label="Edit" onPress={() => navigation.navigate('Add', { id: recipe.id })} />
                  <Button tone="plain" label="Delete" onPress={() => setRemoving(true)} />
                </View>
              )}
            </View>
          )}
          {unsure.length > 0 && <Text kind="small" style={s.note}>We can’t check {joinWords(unsure)} against your diet. Read the label first.</Text>}
        </View>

        {!dish.blocked && <TranslateCard key={recipe.id} recipe={recipe} reading={reading} />}
        {video && <RecipeVideo video={video} {...(recipe.source ? { page: recipe.source } : {})} />}
        {recipe.steak && !dish.blocked && <View style={{ paddingHorizontal: space.l, paddingBottom: space.m, gap: space.m }}><Text kind="heading">How do you like your steak?</Text><SteakChoice /></View>}
        <View style={s.rowHead}>
          <Text kind="heading">Ingredients</Text>
          <Stepper value={servings} onChange={setServings} unit={['serving', 'servings']} />
        </View>

        {parts.map((part, at) => (
        <View key={at} style={s.part}>
        {part.name !== '' && <Text kind="strong" tint={color.accent} accessibilityRole="header" style={s.partName} raw={!!reading.lang}>{reading.lang ? reading.say(part.name) === part.name ? reading.line(part.name) : reading.say(part.name) : part.name}</Text>}
        {part.lines.map(({ l, share, first }, n) => {
          const whole = l.amounts.length ? l.amounts : [amountFor(l.line, servings / recipe.servings, isBaking(recipe))];
          const shown = share === undefined ? whole : whole.map((a) => ({ ...a, qty: a.qty * share }));
          const reason = why(l);
          const out = l.status === 'left-out';
          const have = first && (l.status === 'missing' || out) && engine.allowed(shown[0]!.id, prefs) && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr(`I have ${joinWords(shown.map((a) => many(a.id)))}`)} onPress={() => addToPantry(shown.map((a) => a.id))} style={s.link}>
              <Text kind="small" tint={color.accent} style={s.linkText}>I have it</Text>
            </Pressable>
          );
          return (
            <View key={l.line.id} style={[s.line, n > 0 && s.under]}>
              <View style={[s.dish, l.status === 'swapped' && { borderWidth: 3, borderColor: color.accent }, out && { opacity: 0.45 }]}><Food id={shown[0]!.id} size={32} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: font.medium }} tint={out ? color.muted : color.ink} raw={!!reading.lang}>{reading.line(joinWords(shown.map(say)))}</Text>
                {!out && !['', '0 kcal'].includes(kcal(shown)) && <Text kind="small" tint={color.muted}>{kcal(shown)}</Text>}
                {!out && grams(shown) !== '' && <Text kind="small" tint={color.muted}>{grams(shown)}</Text>}
                {reason && <Text kind="small" tint={l.status === 'missing' ? color.amber : l.status === 'swapped' ? color.accent : color.muted}>{reason}</Text>}
                {large && have && <View style={{ alignItems: 'flex-start' }}>{have}</View>}
              </View>
              {!large && have}
              {first && l.options.length > 0 && <IconButton icon="swap" label={`Swap ${many(l.line.id)}`} tint={color.accent} onPress={() => setOpenId(l.line.id)} />}
            </View>
          );
        })}
        </View>
        ))}
        {recipe.water && <Text tint={color.muted} style={{ paddingHorizontal: space.l, paddingTop: space.s }}>{`Plus ${recipe.water.map((w) => formatAmount({ ...w, qty: (w.qty * servings) / recipe.servings })).join(' and ')} water`}</Text>}

        {energy && <Text kind="small" tint={color.muted} style={{ paddingHorizontal: space.l, paddingTop: space.s }}>Calories are averages. Brands and sizes differ.</Text>}
        {need.length > 0 && !dish.blocked && (
          <View style={{ paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, alignItems: 'flex-start' }}>
            {listed
              ? <Button tone="plain" icon="check" label="On your list. Open it" onPress={() => navigation.navigate('Shopping')} />
              : <Button tone="plain" icon="plus" label={`Add ${need.length === 1 ? 'the missing item' : `${need.length} missing items`} to list`} onPress={() => addMissing(recipe.id, need)} />}
          </View>
        )}
        <Text kind="heading" style={{ paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.s }}>Method</Text>
        {language() !== 'en' && !recipe.custom && !reading.lang && <Text kind="small" tint={color.muted} style={{ paddingHorizontal: space.l }}>The steps are in English for now.</Text>}
        {steps.map((st, i) => (
          <View key={i}>
          {st.part && <Text kind="strong" tint={color.accent} accessibilityRole="header" raw={!!reading.lang} style={s.stepPart}>{reading.lang ? reading.line(reading.say(st.part)) : st.part}</Text>}
          <View style={s.step}>
            <View style={s.number}><Text kind="strong" tint={color.accent} maxFontSizeMultiplier={1.3}>{i + 1}</Text></View>
            <View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
              <Text raw>{own(reading.say(st.text))}</Text>
              {st.notes.map((n) => <Text raw key={n} kind="small" style={s.note}>{own(reading.say(n))}</Text>)}
              {st.minutes && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Glyph name="timer" size={16} tint={color.muted} /><Text kind="small" tint={color.muted}>{st.minutes} min</Text></View>}
            </View>
          </View>
          </View>
        ))}
        </View>
      </ScrollView>

      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}><View style={page}>
        {dish.blocked
          ? <Text tint={color.tomato}>{whyBlocked(dish, many)}</Text>
          : resuming ? (
            <View style={{ gap: space.s }}>
              <Button label={`Resume cooking, step ${resuming.step + 1}`} onPress={() => navigation.navigate('Cook')} />
              <Button tone="plain" label="Start again" onPress={start} />
            </View>
          ) : <Button label="Start cooking" onPress={start} />}
      </View></View>
      {replacing && <Ask title="Start this instead?" yes="Start" no="Keep the timer" onNo={() => setReplacing(false)} onYes={cook}>A timer for {engine.recipe(cooking!.recipeId)?.title} is still running and will be cancelled.</Ask>}

      {open && (
        <SwapSheet line={open} canUseOriginal={engine.allowed(open.line.id, prefs)} onClose={() => setOpenId(null)}
          onPick={(pick) => { setOverrides((o) => ({ ...o, [open.line.id]: pick })); setOpenId(null); }} />
      )}
    </View>
  );
}

function SwapSheet({ line, canUseOriginal, onPick, onClose }: { line: ResolvedLine; canUseOriginal: boolean; onPick: (id: string) => void; onClose: () => void }) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, pantry, prefs } = useApp();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);

  const name = engine.ingredient(line.line.id).many;
  const home = pantry.includes(line.line.id) || prefs.staples.includes(line.line.id);
  const rows = [
    ...(canUseOriginal ? [{ id: 'original', foods: [line.line.id], title: engine.ingredient(line.line.id).name, note: 'As the recipe is written.', tag: 'Original', home }] : []),
    ...line.options.map(({ sub, inKitchen }) => {
      const label = joinWords(sub.use.map((p) => engine.ingredient(p.id).many));
      return { id: sub.id, foods: sub.use.map((p) => p.id), title: label[0]!.toUpperCase() + label.slice(1), note: sub.note, tag: closeness(sub.close), home: inKitchen };
    }),
  ];
  const current = line.sub?.id ?? 'original';

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={onClose} style={s.shade} />
      <View style={[s.sheet, { paddingBottom: insets.bottom + space.m }]}>
        <View style={s.sheetHead}>
          <Text kind="heading" style={{ flex: 1 }}>Swap {name}</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView>
          {rows.map((r) => (
            <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ checked: r.id === current }} onPress={() => onPick(r.id)}
              style={({ pressed }) => [s.option, r.id === current && { backgroundColor: color.tint }, pressed && { opacity: 0.7 }]}>
              <View style={{ width: 44, alignItems: 'center' }}>{r.foods.map((f) => <Food key={f} id={f} size={r.foods.length > 1 ? 30 : 40} />)}</View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text kind="strong">{r.title}</Text>
                <Text kind="small" raw={r.id !== 'original'}>{r.id === 'original' ? r.note : own(r.note)}</Text>
                <Text kind="small" tint={r.home ? color.leaf : color.amber} style={{ fontFamily: font.medium }}>{r.tag}, {r.home ? 'in your kitchen' : 'not in your kitchen'}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  hero: { backgroundColor: color.band, alignItems: 'center', paddingHorizontal: space.m, paddingBottom: space.l },
  bar: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', zIndex: 1 },
  round: { backgroundColor: color.surface },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, paddingTop: space.s },
  rowHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.l, paddingVertical: space.s },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, paddingVertical: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: color.panel },
  factText: { fontFamily: font.medium, fontSize: 15 },
  part: { marginHorizontal: space.m, marginBottom: space.m, borderRadius: 20, backgroundColor: color.panel, overflow: 'hidden' },
  partName: { paddingHorizontal: space.m, paddingTop: space.m, paddingBottom: space.xs },
  stepPart: { paddingHorizontal: space.l, paddingTop: space.m },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.panel },
  under: { borderTopWidth: 1, borderTopColor: color.line },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingStart: space.m, paddingEnd: space.xs, paddingVertical: 6 },
  dish: { width: 46, height: 46, borderRadius: 23, backgroundColor: color.food, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 6, alignSelf: 'center' },
  linkText: { fontFamily: font.bold, textDecorationLine: 'underline' },
  step: { flexDirection: 'row', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m },
  note: { backgroundColor: color.tint, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden' },
  foot: { paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(16,28,68,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, marginHorizontal: 'auto', maxWidth: 640, maxHeight: '80%', backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingStart: space.l, paddingEnd: space.s, paddingVertical: space.m },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m },
}));
