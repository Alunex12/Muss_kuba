import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  buildRecipe, cleanLink, cuisines, dietExcludes, draftLines, draftProblem, emptyDraft, formatAmount, joinWords, normalize, platformNames, platformOf, stepLines, type Draft,
} from '@musskuba/core';
import { ReadError } from '../data/errors';
import { canPaste, choose, onPaste, takePhoto, type Media } from '../data/pictures';
import { canRead, readRecipe, type Source } from '../data/reader';
import { examples, type Example } from '../data/samples';
import { amountName, useApp } from '../data/store';
import type { Stack } from '../nav';
import { Food, Glyph, type GlyphName } from '../ui/art';
import { Button, Chip, IconButton, Text } from '../ui/kit';
import { color, font, space } from '../ui/theme';

const ways = { photo: 'Photo or video', link: 'Link', text: 'Text', form: 'Type it in' } as const;
type Way = keyof typeof ways;
const offered = (Object.keys(ways) as Way[]).filter((w) => canRead || w === 'text' || w === 'form');

const BigButton = ({ icon, label, onPress }: { icon: GlyphName; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.big, pressed && { opacity: 0.8 }]}>
    <Glyph name={icon} size={34} tint={color.cobalt} />
    <Text kind="strong" tint={color.cobalt} style={{ textAlign: 'center' }}>{label}</Text>
  </Pressable>
);

const Field = ({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) => (
  <View style={{ gap: 6, flexGrow: 1 }}>
    <View><Text kind="strong">{label}</Text>{hint && <Text kind="small" tint={color.muted}>{hint}</Text>}</View>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} style={[s.input, rest.multiline && s.area, style]} {...rest} />
  </View>
);

const isEmpty = (d: Draft) => !d.title && !d.ingredients && !d.steps;

export function AddRecipe({ route, navigation }: NativeStackScreenProps<Stack, 'Add'>) {
  const insets = useSafeAreaInsets();
  const { engine, prefs, own, draft: kept, setDraft: keep, saveOwn, incoming } = useApp();
  const editing = own.find((o) => o.recipe.id === route.params?.id);
  // Editing works on its own copy, so it never overwrites a new recipe someone left half finished.
  const [edited, setEdited] = useState<Draft | null>(editing?.draft ?? null);
  const draft = edited ?? kept;
  const setDraft = (d: Draft) => (edited ? setEdited(d) : keep(d));
  const change = (part: Partial<Draft>) => { setProblem(null); setDraft({ ...draft, ...part }); };

  const [way, setWay] = useState<Way>(editing || !isEmpty(kept) ? 'form' : offered[0]!);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [example, setExample] = useState<Example | null>(null);
  /** What was in the form before a reading replaced it. */
  const [previous, setPrevious] = useState<Draft | null>(null);
  const [more, setMore] = useState(false);
  const [reading, setReading] = useState<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const fail = (e: unknown) => {
    setError(e instanceof ReadError ? e.message : 'Something went wrong. Try again, or type the recipe in.');
    setMore(e instanceof ReadError && e.more);
  };
  /** One video, or up to six pictures: a video is already read as a series of stills. */
  const add = (found: Media[]) => {
    if (!found.length) return;
    setError(null);
    setExample(null);
    const video = found.find((m) => m.video);
    setMedia((old) => (video ? [video] : [...old.filter((m) => !m.video), ...found].slice(0, 6)));
    setWay('photo');
  };
  const pickFrom = (from: () => Promise<Media[]>) => { from().then(add, fail); };
  const go = (w: Way) => { reading?.abort(); setError(null); setExample(null); setWay(w); };

  useEffect(() => (way === 'form' ? undefined : onPaste(add)), [way]);
  useEffect(() => {
    if (!incoming || editing) return;
    useApp.setState({ incoming: null });
    setError(null);
    setNote(null);
    if (!canRead) {
      setText(incoming.text);
      setWay('text');
      setError('This version of Muss Kuba can’t read photos or links yet. Paste the recipe’s text here instead.');
    } else if (incoming.media.length) add(incoming.media);
    else if (incoming.url) {
      setUrl(incoming.url);
      // Share text is often just "Check out this video". Only something longer can be a caption.
      setCaption(incoming.text.length > 80 ? incoming.text : '');
      setWay('link');
    } else { setText(incoming.text); setWay('text'); }
  }, [incoming, editing]);
  useEffect(() => () => reading?.abort(), [reading]);

  const show = (found: Draft, about?: string) => {
    setPrevious(isEmpty(draft) ? null : draft);
    setDraft(found);
    setNote(about || null);
    setWay('form');
  };

  const read = async (source: Source) => {
    const stop = new AbortController();
    setReading(stop);
    setError(null);
    setNote(null);
    setMore(false);
    try {
      const result = await readRecipe(source, engine.catalog.ingredients, stop.signal);
      if (stop.signal.aborted) return;
      show(result.draft, result.note);
    } catch (e) {
      if (!stop.signal.aborted) fail(e);
    } finally { setReading(null); }
  };

  const link = cleanLink(url);
  const social = link && platformOf(link) !== 'web' ? platformNames[platformOf(link)] : null;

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
            {offered.map((w) => <Chip dark key={w} label={ways[w]} on={way === w} onPress={() => go(w)} />)}
          </ScrollView>
        )}
      </View>

      <ScrollView key={way} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.l, gap: space.l, paddingBottom: space.xl }}>
        {way === 'photo' && (
          <>
            <View style={{ gap: space.xs }}>
              <Text kind="heading">Show us the recipe, or just the dish</Text>
              <Text tint={color.muted}>A screenshot, a cookbook page, a handwritten card or a short cooking video. With only a photo of the food, you get a best guess.{canPaste ? ' You can also paste a picture.' : ''}</Text>
            </View>
            {media.length > 0 && (
              <View style={s.wrap}>
                {media.map((m, i) => (
                  <View key={m.uri}>
                    {m.video
                      ? <View style={[s.thumb, s.film]}><Glyph name="film" size={36} tint={color.cobalt} /><Text kind="small">Video</Text></View>
                      : <Image source={{ uri: m.uri }} accessibilityLabel={`Picture ${i + 1}`} style={s.thumb} resizeMode="cover" />}
                    <IconButton icon="close" label={m.video ? 'Remove video' : `Remove picture ${i + 1}`} onPress={() => setMedia(media.filter((x) => x !== m))} style={s.remove} />
                  </View>
                ))}
              </View>
            )}
            {!reading && media.length > 0 && <Button label="Get the recipe" onPress={() => read({ kind: 'media', media })} />}
            {!reading && (
              <View style={{ flexDirection: 'row', gap: space.m }}>
                <BigButton icon="camera" label="Take a photo" onPress={() => pickFrom(takePhoto)} />
                <BigButton icon="photo" label={media.length ? 'Add from library' : 'Choose from library'} onPress={() => pickFrom(choose)} />
              </View>
            )}
          </>
        )}
        {way === 'text' && (
          <>
            <Field label="Recipe text" hint={canRead ? 'Paste it from anywhere. It doesn’t need to be tidy.' : 'Paste it from anywhere. It works best with “Ingredients” and “Method” headings.'} multiline value={text} onChangeText={setText} style={{ minHeight: 240 }} />
            {!reading && <Button label="Get the recipe" disabled={text.trim().length < 20} onPress={() => read({ kind: 'text', text })} />}
          </>
        )}
        {way === 'link' && (
          <>
            <Field label="Link to the recipe" hint="TikTok, Instagram or any recipe website." value={url} onChangeText={(t) => { setUrl(t); setError(null); }} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" inputMode="url" />
            {social && (
              <Field label={`Caption from ${social}`} hint={`Optional, but it’s the surest way. In ${social}, open the caption, copy it and paste it here.`} multiline value={caption} onChangeText={(t) => { setCaption(t); setError(null); }} style={{ minHeight: 110 }} />
            )}
            {!reading && <Button label="Get the recipe" disabled={!link} onPress={() => read({ kind: 'link', url, caption: social ? caption.trim() : '' })} />}
          </>
        )}
        {reading && (
          <View style={s.reading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={color.cobalt} />
            <Text style={{ flex: 1 }}>{way === 'link' ? 'Looking for the recipe. This can take a minute.' : media.some((m) => m.video) && way === 'photo' ? 'Watching the video for the recipe. This can take a minute or two.' : 'Reading the recipe. This can take a minute.'}</Text>
            <Button tone="plain" label="Stop" onPress={() => { reading.abort(); setReading(null); }} />
          </View>
        )}
        {error !== null && error !== '' && (
          <View style={s.error} accessibilityLiveRegion="assertive">
            <Text>{error}</Text>
            {more && way === 'link' && <Button tone="plain" icon="photo" label="Add screenshots or a video" onPress={() => { setError(null); setWay('photo'); }} />}
          </View>
        )}
        {way !== 'form' && !reading && canRead && <Text kind="small" tint={color.muted}>{Platform.OS === 'web' ? 'Claude reads it using your Claude usage.' : 'Photos, videos and links are sent to Claude to be read.'} You can check and change everything before saving.</Text>}
        {way !== 'form' && !reading && examples.length > 0 && (
          <View style={s.examples}>
            <View>
              <Text kind="strong">See how it works</Text>
              <Text kind="small">Sample inputs and outputs. These don’t use Claude.</Text>
            </View>
            <View style={s.wrap}>{examples.map((x) => <Chip key={x.id} label={x.label} on={example?.id === x.id} onPress={() => setExample(example?.id === x.id ? null : x)} />)}</View>
            {example && (
              <>
                <Text kind="small" style={{ fontFamily: font.bold }}>{example.from}</Text>
                <Text>{example.input}</Text>
                <Button label="Show the result" onPress={() => { show(example.draft, `Sample output. ${example.note}`); setExample(null); }} />
              </>
            )}
          </View>
        )}

        {way === 'form' && (
          <>
            {note && <Text style={s.note}>{note}</Text>}
            {previous && <Button tone="plain" label="Bring back what I had before" onPress={() => { setDraft(previous); setPrevious(null); setNote(null); }} />}
            <Field label="Name" value={draft.title} onChangeText={(title) => change({ title })} />
            <View style={{ flexDirection: 'row', gap: space.m }}>
              <View style={{ flex: 1, minWidth: 0 }}><Field label="Minutes" inputMode="numeric" value={draft.minutes} onChangeText={(minutes) => change({ minutes })} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Field label="Servings" inputMode="numeric" value={draft.servings} onChangeText={(servings) => change({ servings })} /></View>
            </View>
            <Field label="Ingredients" hint="One per line, like “200 g flour”." multiline value={draft.ingredients} onChangeText={(ingredients) => change({ ingredients })} style={{ minHeight: 170 }} />
            {lines.length > 0 && (
              <View style={{ gap: space.s }}>
                <Text kind="small" tint={color.muted}>Muss Kuba reads this as:</Text>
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
            {against.length > 0 && <Text tint={color.tomato}>Doesn’t fit your preferences: {joinWords(against.map((l) => l.name))}. Muss Kuba will look for a swap.</Text>}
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
  big: { flex: 1, minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: space.s, padding: space.m, borderRadius: 20, backgroundColor: color.butterPale },
  film: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  error: { gap: space.m, borderRadius: 14, padding: space.m, backgroundColor: '#FDE9E5' },
  examples: { gap: space.m, borderRadius: 20, padding: space.l, backgroundColor: color.dish },
  area: { textAlignVertical: 'top' },
  thumb: { width: 104, height: 140, borderRadius: 12, backgroundColor: color.dish },
  remove: { position: 'absolute', right: 2, top: 2, backgroundColor: color.enamel },
  reading: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.dish, borderRadius: 16, padding: space.m },
  note: { backgroundColor: color.butter, borderRadius: 14, padding: space.m, overflow: 'hidden' },
  read: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.dish, borderRadius: 18, paddingLeft: 6, paddingRight: 12, minHeight: 36 },
  foot: { gap: space.s, paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.enamel },
});
