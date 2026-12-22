import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildRecipe, dietExcludes, draftLines, draftProblem, emptyDraft, formatAmount, joinWords, normalize, stepLines, type Draft } from '@larder/core';
import { canPick, onPastePictures, pickPictures, type Picture } from '../data/pictures';
import { cuisines, ReadError, readRecipe, type Source } from '../data/reader';
import { amountName, useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food } from '../ui/art';
import { Button, Chip, IconButton, Text } from '../ui/kit';
import { color, font, space } from '../ui/theme';

const ways = { image: 'Screenshot', text: 'Text', link: 'Link', form: 'Type it in' } as const;
type Way = keyof typeof ways;
/** Reading pictures and links needs Claude, which only the published web page has. */
const offered = (Object.keys(ways) as Way[]).filter((w) => canPick || w === 'text' || w === 'form');

const Field = ({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) => (
  <View style={{ gap: 6, flexGrow: 1 }}>
    <View><Text kind="strong">{label}</Text>{hint && <Text kind="small" tint={color.muted}>{hint}</Text>}</View>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} style={[s.input, rest.multiline && s.area, style]} {...rest} />
  </View>
);

const isEmpty = (d: Draft) => !d.title && !d.ingredients && !d.steps;

export function AddRecipe({ route, navigation }: NativeStackScreenProps<Stack, 'Add'>) {
  const insets = useSafeAreaInsets();
  const { engine, prefs, own, draft: kept, setDraft: keep, saveOwn } = useApp();
  const editing = own.find((o) => o.recipe.id === route.params?.id);
  // Editing works on its own copy, so it never overwrites a new recipe someone left half finished.
  const [edited, setEdited] = useState<Draft | null>(editing?.draft ?? null);
  const draft = edited ?? kept;
  const setDraft = (d: Draft) => (edited ? setEdited(d) : keep(d));
  const change = (part: Partial<Draft>) => { setProblem(null); setDraft({ ...draft, ...part }); };

  const [way, setWay] = useState<Way>(editing || !isEmpty(kept) ? 'form' : offered[0]!);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [reading, setReading] = useState<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const add = (p: Picture[]) => { setError(null); setPictures((old) => [...old, ...p]); };
  useEffect(() => (way === 'form' ? undefined : onPastePictures((p) => { setWay('image'); add(p); })), [way]);
  useEffect(() => () => reading?.abort(), [reading]);

  const read = async (source: Source) => {
    const stop = new AbortController();
    setReading(stop);
    setError(null);
    setNote(null);
    try {
      const result = await readRecipe(source, engine.catalog.ingredients, stop.signal);
      if (stop.signal.aborted) return;
      setDraft(result.draft);
      setNote(result.note ?? null);
      setWay('form');
    } catch (e) {
      if (!stop.signal.aborted) setError(e instanceof ReadError ? e.message : 'Something went wrong. Try again, or type the recipe in.');
    } finally { setReading(null); }
  };

  const link = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
  const linkOk = /^https?:\/\/[^\s/]+\.[^\s/]{2,}/i.test(link);

  const lines = useMemo(() => draftLines(draft, engine), [draft, engine]);
  const steps = stepLines(draft.steps).length;
  const flagged = lines.filter((l) => l.ingredient.traits.includes('pork') || l.ingredient.traits.includes('alcohol'));
  const barred = new Set(prefs.diets.flatMap((d) => dietExcludes[d]));
  const against = lines.filter((l) => !flagged.includes(l) && (prefs.avoid.includes(l.ingredient.id) || l.ingredient.traits.some((t) => barred.has(t))));

  // Taken out of the ingredients, but still named in the steps.
  const stale = Object.keys(draft.facts).filter((n) => !lines.some((l) => normalize(l.name) === n) && normalize(draft.steps).includes(n));

  const save = () => {
    const wrong = draftProblem(draft, engine);
    if (wrong) { setProblem(wrong); return; }
    const id = editing?.recipe.id ?? `own_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    saveOwn(buildRecipe(draft, engine, id));
    if (editing) { navigation.goBack(); return; }
    keep(emptyDraft);
    navigation.replace('Recipe', { id });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.enamel }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <IconButton icon="back" label="Back" tint={color.enamel} onPress={() => navigation.goBack()} />
          <Text kind="title" tint={color.enamel} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>{editing ? 'Edit recipe' : 'Add a recipe'}</Text>
        </View>
        {!editing && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.m }}>
            {offered.map((w) => <Chip dark key={w} label={ways[w]} on={way === w} onPress={() => { reading?.abort(); setError(null); setWay(w); }} />)}
          </ScrollView>
        )}
      </View>

      <ScrollView key={way} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.l, gap: space.l, paddingBottom: space.xl }}>
        {way === 'image' && (
          <>
            <Text>Add one or more screenshots or photos of the recipe. Include both the ingredients and the steps.{canPick ? ' You can also paste a picture here.' : ''}</Text>
            {pictures.length > 0 && (
              <View style={s.wrap}>
                {pictures.map((p, i) => (
                  <View key={p.url}>
                    <Image source={{ uri: p.url }} accessibilityLabel={`Picture ${i + 1}`} style={s.thumb} resizeMode="cover" />
                    <IconButton icon="close" label={`Remove picture ${i + 1}`} onPress={() => { URL.revokeObjectURL(p.url); setPictures(pictures.filter((x) => x !== p)); }} style={s.remove} />
                  </View>
                ))}
              </View>
            )}
            {!reading && <Button tone={pictures.length ? 'plain' : 'cobalt'} icon="plus" label={pictures.length ? 'Add another' : 'Choose pictures'} onPress={() => pickPictures(add)} />}
            {!reading && pictures.length > 0 && <Button label="Read recipe" onPress={() => read({ kind: 'images', images: pictures.map((p) => p.blob) })} />}
          </>
        )}
        {way === 'text' && (
          <>
            <Field label="Recipe text" hint={canPick ? 'Paste it from anywhere. It doesn’t need to be tidy.' : 'Paste it from anywhere. It works best with “Ingredients” and “Method” headings.'} multiline value={text} onChangeText={setText} style={{ minHeight: 240 }} />
            {!reading && <Button label="Read recipe" disabled={text.trim().length < 20} onPress={() => read({ kind: 'text', text })} />}
          </>
        )}
        {way === 'link' && (
          <>
            <Field label="Link to the recipe" hint="Larder looks it up with a web search. It can’t open the page itself, so well-known sites work best." value={url} onChangeText={setUrl} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" inputMode="url" />
            {!reading && <Button label="Find recipe" disabled={!linkOk} onPress={() => read({ kind: 'link', url: link })} />}
          </>
        )}
        {reading && (
          <View style={s.reading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={color.cobalt} />
            <Text style={{ flex: 1 }}>{way === 'link' ? 'Looking for the recipe. This can take a minute.' : 'Reading the recipe. This can take a minute.'}</Text>
            <Button tone="plain" label="Stop" onPress={() => { reading.abort(); setReading(null); }} />
          </View>
        )}
        {error && <Text tint={color.tomato} accessibilityLiveRegion="assertive">{error}</Text>}
        {way !== 'form' && canPick && !reading && <Text kind="small" tint={color.muted}>Claude reads the recipe using your Claude usage. You can check and change everything before saving.</Text>}

        {way === 'form' && (
          <>
            {note && <Text style={s.note}>{note}</Text>}
            <Field label="Name" value={draft.title} onChangeText={(title) => change({ title })} />
            <View style={{ flexDirection: 'row', gap: space.m }}>
              <View style={{ flex: 1, minWidth: 0 }}><Field label="Minutes" inputMode="numeric" value={draft.minutes} onChangeText={(minutes) => change({ minutes })} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Field label="Servings" inputMode="numeric" value={draft.servings} onChangeText={(servings) => change({ servings })} /></View>
            </View>
            <Field label="Ingredients" hint="One per line, like “200 g flour”." multiline value={draft.ingredients} onChangeText={(ingredients) => change({ ingredients })} style={{ minHeight: 170 }} />
            {lines.length > 0 && (
              <View style={{ gap: space.s }}>
                <Text kind="small" tint={color.muted}>Larder reads this as:</Text>
                <View style={s.wrap}>
                  {lines.map((l) => (
                    <View key={l.ingredient.id} style={[s.read, l.isNew && { backgroundColor: color.butterPale }]}>
                      <Food id={l.ingredient.id} size={24} />
                      <Text kind="small">{`${formatAmount(l)} ${amountName(engine, { ...l, id: l.ingredient.id }, l.ingredient)}`.trim()}{l.isNew ? ' (new)' : ''}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            {flagged.length > 0 && <Text tint={color.tomato}>Contains pork or alcohol: {joinWords(flagged.map((l) => l.name))}. Change it above and in the steps if you want something else.</Text>}
            {against.length > 0 && <Text tint={color.tomato}>Doesn’t fit your preferences: {joinWords(against.map((l) => l.name))}. Larder will look for a swap.</Text>}
            <Field label="Steps" hint="One per line. Leave amounts out, since they’re shown beside each step. A time like “10 minutes” becomes a timer." multiline value={draft.steps} onChangeText={(t) => change({ steps: t })} style={{ minHeight: 220 }} />
            {stale.length > 0 && <Text tint={color.tomato}>The steps still mention {joinWords(stale)}, which isn’t in the ingredients.</Text>}
            {steps > 0 && <Text kind="small" tint={color.muted}>{steps} {steps === 1 ? 'step' : 'steps'}</Text>}
            <View style={{ gap: space.s }}>
              <Text kind="strong">Cuisine</Text>
              <View style={s.wrap}>{cuisines.map((c) => <Chip key={c} label={c} on={draft.cuisine === c} onPress={() => change({ cuisine: c })} />)}</View>
            </View>
            {!editing && !isEmpty(draft) && <Button tone="plain" label="Clear the form" onPress={() => { keep(emptyDraft); setNote(null); setProblem(null); }} />}
          </>
        )}
      </ScrollView>

      {way === 'form' && (
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
          {problem && <Text tint={color.tomato} accessibilityLiveRegion="assertive">{problem}</Text>}
          <Button label="Save recipe" onPress={save} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  head: { backgroundColor: color.cobalt, paddingHorizontal: space.s, paddingBottom: space.m, gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  input: { width: '100%', minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: color.line, paddingHorizontal: 14, paddingVertical: 11, fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.ink, backgroundColor: color.enamel },
  area: { textAlignVertical: 'top' },
  thumb: { width: 104, height: 140, borderRadius: 12, backgroundColor: color.dish },
  remove: { position: 'absolute', right: 2, top: 2, backgroundColor: color.enamel },
  reading: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.dish, borderRadius: 16, padding: space.m },
  note: { backgroundColor: color.butter, borderRadius: 14, padding: space.m, overflow: 'hidden' },
  read: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.dish, borderRadius: 18, paddingLeft: 6, paddingRight: 12, minHeight: 36 },
  foot: { gap: space.s, paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.enamel },
});
