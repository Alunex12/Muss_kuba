import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View, type TextInputProps } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  buildRecipe, cleanLink, closest, suggestIcon, cuisines, draftLines, draftParts, draftProblem, emptyDraft, excludedTraits, fillFromSteps, formatAmount, joinWords, mealTypes, missingFromList, partOf, normalize, platformNames, platformOf, prepSteps, splitShared, stepLines, tidyVideo, withPrep, type Draft, type HowMany, type Video,
} from '@musskuba/core';
import { ReadError } from '../data/errors';
import { choose, onPaste, takePhoto, type Media } from '../data/pictures';
import { readRecipe, type Listed, type Source } from '../data/reader';
import { examples, openExample } from '../data/samples';
import { amountName, useApp, type Batch } from '../data/store';
import type { Stack } from '../nav';
import { Food, FoodIcon, Glyph, type GlyphName } from '../ui/art';
import { Button, Chip, IconButton, NumberField, Text, Input } from '../ui/kit';
import { makeStyles, useColor } from '../ui/scheme';
import { font, page, space } from '../ui/theme';
import { videoFacts } from '../ui/Video';
import { own as theirs, rtl, tr } from '../i18n/tr';

const ways = { photo: 'Photo', link: 'Link', text: 'Text', form: 'Type it in' } as const;
/** `several` is the list of recipes found in one source. It has no tab of its own. */
const counts: [HowMany, string][] = [['auto', 'Work it out'], ['one', 'One'], ['several', 'Several']];
type Way = keyof typeof ways | 'several' | 'list';
/** The sections offered with one tap. Any other name can be typed, with a colon after it. */
const PARTS = ['Sauce', 'Meat', 'Toppings', 'Marinade', 'Dough', 'Salad'] as const;
const offered = Object.keys(ways) as (keyof typeof ways)[];

function BigButton({ icon, label, onPress }: { icon: GlyphName; label: string; onPress: () => void }) {
  const color = useColor();
  const s = useStyles();
  return (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.big, pressed && { opacity: 0.8 }]}>
    <Glyph name={icon} size={34} tint={color.accent} />
    <Text kind="strong" tint={color.accent} style={{ textAlign: 'center' }}>{label}</Text>
  </Pressable>
  );
}

function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) {
  const color = useColor();
  const s = useStyles();
  return (
  <View style={{ gap: 6, flexGrow: 1 }}>
    <View><Text kind="strong">{label}</Text>{hint && <Text kind="small" tint={color.muted}>{hint}</Text>}</View>
    <Input accessibilityLabel={tr(label)} placeholderTextColor={color.muted} style={[s.input, rest.multiline && s.area, style]} {...rest} />
  </View>
  );
}

/** Keeps typing on this screen. Saving every letter rewrote the app's whole storage and redrew the screens behind, so it waits for a pause. */
function useDraft(edited: Draft | undefined) {
  const [draft, show] = useState<Draft>(() => edited ?? useApp.getState().draft);
  const latest = useRef(draft);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const keep = () => {
    clearTimeout(timer.current);
    if (!edited && useApp.getState().draft !== latest.current) useApp.getState().setDraft(latest.current);
  };
  const setDraft = (d: Draft, now = false) => {
    latest.current = d;
    show(d);
    clearTimeout(timer.current);
    if (now) keep(); else timer.current = setTimeout(keep, 600);
  };
  const last = useRef(keep);
  last.current = keep;
  useEffect(() => {
    const away = AppState.addEventListener('change', (state) => { if (state !== 'active') last.current(); });
    return () => { away.remove(); last.current(); };
  }, []);
  return [draft, setDraft] as const;
}

const isEmpty = (d: Draft) => !d.title && !d.ingredients && !d.steps;

export function AddRecipe({ route, navigation }: NativeStackScreenProps<Stack, 'Add'>) {
  const color = useColor();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { engine, prefs, own, saveOwn, incoming, batch } = useApp();
  const editing = own.find((o) => o.recipe.id === route.params?.id);
  // Editing works on its own copy, so it never overwrites a new recipe someone left half finished.
  const [draft, setDraft] = useDraft(editing?.draft);
  const change = (part: Partial<Draft>) => { setProblem(null); setDraft({ ...draft, ...part }); };

  const [way, setWay] = useState<Way>(!editing && batch ? 'several' : editing || !isEmpty(draft) ? 'form' : offered[0]!);
  /** Which of several recipes is open in the form, and what the form held before. */
  const [open, setOpen] = useState<{ at: number; before: Draft } | null>(null);
  const setBatch = (b: Batch | null) => useApp.setState({ batch: b });
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [progress, setProgress] = useState<[done: number, of: number] | null>(null);
  /** What was in the form before a reading replaced it. */
  const [previous, setPrevious] = useState<Draft | null>(null);
  const [more, setMore] = useState(false);
  const [count, setCount] = useState<HowMany>('auto');
  /** The words of the last reading, to sort them again as one recipe or several. */
  const [last, setLast] = useState<{ text: string; source: string; video?: Video } | null>(null);
  /** Added to the ingredients because the steps name them. */
  const [filled, setFilled] = useState<{ id: string; line: string }[]>([]);
  /** Missing on purpose: deleted by hand, or never listed in a recipe that is being edited. */
  const refused = useRef<string[]>(editing ? missingFromList(draft, engine, prefs.staples).map((i) => i.id) : []);
  /** The dishes on a page that only names them, to pick from. */
  const [listed, setListed] = useState<(Listed & { on: boolean })[]>([]);
  const [unread, setUnread] = useState<Listed[]>([]);
  const [reading, setReading] = useState<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Amounts that were hard to read. Shown until the line is changed or the recipe is saved. */
  const [unsure, setUnsure] = useState<string[]>([]);
  const doubtful = (d: Draft) => { const all = d.ingredients.split('\n').map(normalize); return unsure.filter((u) => all.includes(normalize(u))); };

  /** Lines that may not belong to the recipe, such as a comment on the page. Shown until they are kept, deleted or changed. */
  const [odd, setOdd] = useState<string[]>([]);
  const video = useMemo(() => tidyVideo(draft.video), [draft.video]);
  const strange = (d: Draft) => { const all = `${d.ingredients}\n${d.steps}`.split('\n').map((l) => l.trim()); return odd.filter((o) => all.includes(o)); };
  const without = (text: string, lines: string[]) => text.split('\n').filter((l) => !lines.includes(l.trim())).join('\n');

  /** An amount that was hard to read is put right, or found to be right. */
  const settle = (was: string, is: string) => {
    if (is !== was) change({ ingredients: draft.ingredients.split('\n').map((l) => (normalize(l) === normalize(was) ? is : l)).join('\n') });
    setUnsure(unsure.filter((u) => normalize(u) !== normalize(was)));
  };

  const fail = (e: unknown) => {
    // The technical reason goes to the log, not on the screen.
    if (!(e instanceof ReadError)) console.error(e);
    setError(e instanceof ReadError ? e.message : 'Something went wrong. Try again, or type the recipe in.');
    setMore(e instanceof ReadError && e.more);
  };
  /** One video, or up to six pictures: a video is already read as a series of stills. */
  const add = (found: Media[]) => {
    if (!found.length) return;
    setError(null);
    const video = found.find((m) => m.video);
    setMedia((old) => (video ? [video] : [...old.filter((m) => !m.video), ...found].slice(0, 6)));
    setWay('photo');
  };
  const pickFrom = (from: () => Promise<Media[]>) => { from().then(add, fail); };
  const go = (w: Way) => { reading?.abort(); setError(null); setWay(w); };

  useEffect(() => (way === 'form' ? undefined : onPaste(add)), [way]);
  useEffect(() => {
    if (!incoming || editing) return;
    useApp.setState({ incoming: null });
    setError(null);
    setNote(null);
    if (incoming.media.length) add(incoming.media);
    else if (incoming.url) {
      setUrl(incoming.url);
      // Share text is often just "Check out this video". Only something longer can be a caption.
      const words = incoming.text.length > 80 ? incoming.text : '';
      setCaption(words);
      setWay('link');
      openLink(incoming.url, words);
    } else { setText(incoming.text); setWay('text'); }
  }, [incoming, editing]);
  useEffect(() => () => reading?.abort(), [reading]);

  /** Chopping and slicing written in the ingredients become the first steps. Redone when the list changes, without touching other steps. */
  const prep = useRef<{ text: string; lines: string[] }>({ text: editing ? draft.ingredients : '', lines: [] });
  const known = (d: Draft) => { prep.current = { text: d.ingredients, lines: [] }; };
  const syncPrep = () => {
    const { text: before, lines: mine } = prep.current;
    if (before === draft.ingredients) return;
    const all = draft.steps.split('\n');
    const others = all.filter((x) => !mine.includes(x));
    // A line that was added here and then deleted by hand stays deleted.
    const refused = mine.filter((x) => !all.includes(x));
    const fresh = prepSteps(draft, engine, others).filter((x) => !refused.includes(x));
    prep.current = { text: draft.ingredients, lines: [...fresh, ...refused] };
    if (fresh.join('\n') !== mine.filter((x) => all.includes(x)).join('\n')) change({ steps: [...fresh, ...(others.join('\n').trim() ? others : [])].join('\n') });
  };
  useEffect(() => { if (way === 'form' && !editing) syncPrep(); }, [way]);

  /** Foods named in the steps go into the ingredients. One that was taken out again stays out. */
  const fill = (d: Draft, before: typeof filled = [], flagged = strange(d)) => {
    const gone = missingFromList(d, engine).filter((i) => before.some((f) => f.id === i.id)).map((i) => i.id);
    refused.current = [...new Set([...refused.current, ...gone])];
    const done = fillFromSteps(d, engine, prefs.staples, refused.current, flagged);
    setFilled([...before.filter((f) => !gone.includes(f.id)), ...done.added]);
    return done;
  };
  const fillNow = () => { const { draft: d, added } = fill(draft, filled); if (added.length) change({ ingredients: d.ingredients }); };

  const show = (raw: Draft, about?: string, flagged = odd) => {
    setPrevious(isEmpty(draft) ? null : draft);
    refused.current = [];
    const { draft: found } = fill(raw, [], flagged);
    prep.current = { text: '', lines: [] };
    setDraft(found, true);
    setNote(about || null);
    setWay('form');
  };

  const read = async (source: Source, how = count) => {
    setProgress(null);
    const stop = new AbortController();
    setReading(stop);
    setError(null);
    setNote(null);
    setMore(false);
    setUnread([]);
    try {
      const result = await readRecipe(source, engine.catalog.ingredients, stop.signal, (done, of) => setProgress([done, of]), how);
      if (stop.signal.aborted) return;
      if (result.list) { setListed(result.list.map((x) => ({ ...x, on: true }))); setWay('list'); return; }
      setUnread(result.missed ?? []);
      const [first, ...rest] = result.found;
      if (source.kind !== 'text') { setUnsure(result.unsure ?? []); setOdd(result.odd ?? []); }
      setLast(result.text ? { text: result.text, source: first!.draft.source, ...(result.video ? { video: result.video } : {}) } : null);
      if (rest.length) {
        setBatch({ items: result.found.map((f) => ({ ...f, draft: withPrep(fillFromSteps(f.draft, engine, prefs.staples, [], result.odd).draft, engine), on: true })), ...(result.whole ? { whole: result.whole } : {}) });
        setWay('several');
      } else {
        // Couldn't be split: the words go to the Text tab, where names can be set apart by hand.
        if (how === 'several' && result.text) setText(result.text.replace(/\n?^§ /gm, '\n\n').trim());
        show(first!.draft, result.note, result.odd);
      }
    } catch (e) {
      if (!stop.signal.aborted) fail(e);
    } finally { setReading(null); setProgress(null); }
  };

  /** A link alone in the Text tab is opened as a link. */
  const readText = () => {
    const { url: only, rest } = splitShared(text);
    if (!only || rest.length > 40) { read({ kind: 'text', text }); return; }
    setUrl(only);
    setCaption('');
    setError(null);
    setWay('link');
    openLink(only);
  };

  /** Sorts the last reading again, without opening the picture or the link again. */
  const sortAgain = (how: HowMany) => {
    if (!last) return;
    setPrevious(null);
    setCount(how);
    // It stands in the Text tab too, where names can be set apart by hand.
    setText(last.text.replace(/\n?^§ /gm, '\n\n').trim());
    read({ kind: 'text', text: last.text, link: last.source, ...(last.video ? { video: last.video } : {}) }, how);
  };

  /** Reads a link as soon as it is pasted or shared, wherever the platform lets apps have its text. */
  const openLink = (found: string, words = '') => {
    if (words || (Platform.OS !== 'web' && platformOf(found) !== 'instagram')) read({ kind: 'link', url: found, caption: words });
  };
  const typeLink = (t: string) => {
    setError(null);
    const pasted = t.length - url.length > 8;
    // Share text often wraps the link in words: "Look at this! https://...".
    const { url: inside, rest } = pasted ? splitShared(t) : { url: null, rest: '' };
    const found = inside ?? (pasted ? cleanLink(t) : null);
    setUrl(inside ?? t);
    if (!found) return;
    const words = rest.length > 80 ? rest : '';
    if (words) setCaption(words);
    reading?.abort();
    openLink(found, words);
  };

  const link = splitShared(url).url ?? cleanLink(url);
  const site = link ? platformOf(link) : 'web';
  const social = site === 'web' ? null : platformNames[site];
  /** Kept with a recipe read from its screenshots, so there is a way back to the video. */
  const post = site === 'instagram' ? link! : '';

  // Letters appear first, the reading below them follows.
  const later = useDeferredValue(draft);
  const lines = useMemo(() => draftLines(later, engine), [later, engine]);
  /** What was read, by part when there are headings such as "Sauce:". */
  const parts = useMemo(() => { const named = draftParts(later, engine); return named.length ? named.map((p) => ({ name: p.name, lines: p.lines.flatMap(({ id, share }) => lines.filter((l) => l.ingredient.id === id).map((l) => (share === undefined ? l : { ...l, qty: l.qty * share }))) })) : [{ name: '', lines }]; }, [later, engine, lines]);
  /** The same thing in two sections isn't a slip, so it needs no word, unless something couldn't be added. */
  const merged = lines.filter((l) => l.from && (l.left || parts.filter((p) => p.lines.some((x) => x.ingredient.id === l.ingredient.id)).length < 2));
  const addPart = (name: string) => change({ ingredients: `${draft.ingredients.trimEnd()}${draft.ingredients.trim() ? '\n' : ''}${tr(name)}:\n` });
  const [details, setDetails] = useState(!!editing);
  const picked = listed.filter((x) => x.on);
  /** New foods, each with the app's own food that is most like it. */
  const strangers = useMemo(() => lines.filter((l) => l.isNew).map((l) => ({ l, like: closest(l.ingredient.name, engine.catalog.ingredients) })), [lines, engine]);
  /** Writes the app's own food in place of a new one, and leaves its amount. */
  const useInstead = (name: string, like: string) => {
    const at = (t: string) => t.toLowerCase().indexOf(name.toLowerCase());
    change({ ingredients: draft.ingredients.split('\n').map((row) => (at(row) < 0 ? row : row.slice(0, at(row)) + like + row.slice(at(row) + name.length))).join('\n') });
  };
  const steps = stepLines(draft.steps).length;
  const flagged = lines.filter((l) => l.ingredient.traits.includes('pork') || l.ingredient.traits.includes('alcohol'));
  const barred = excludedTraits(prefs);
  const against = lines.filter((l) => !flagged.includes(l) && (prefs.avoid.includes(l.ingredient.id) || l.ingredient.traits.some((t) => barred.has(t))));

  // Taken out of the ingredients, but still named in the steps.
  const stale = Object.keys(draft.facts).filter((n) => !lines.some((l) => normalize(l.name) === n) && normalize(draft.steps).includes(n));

  const inList = new Set(draft.ingredients.split('\n').map((l) => l.trim()));
  const addedNow = filled.filter((f) => inList.has(f.line));
  const missed = useMemo(() => missingFromList({ ...later, steps: without(later.steps, odd) }, engine, prefs.staples), [later, odd, engine, prefs.staples]);

  const openOne = (at: number) => { const d = batch!.items[at]!.draft; setFilled([]); refused.current = missingFromList(d, engine, prefs.staples).map((i) => i.id); setOpen({ at, before: draft }); known(d); setDraft(d, true); setPrevious(null); setNote(null); setProblem(null); setWay('form'); };
  const closeOne = (b: Batch | null) => { setBatch(b); known(open!.before); setDraft(open!.before, true); setOpen(null); setProblem(null); setWay('several'); };
  const backToList = () => closeOne({ ...batch!, items: batch!.items.map((x, i) => (i === open!.at ? { ...x, draft } : x)) });
  // On an iPhone, a swipe from the edge would leave the screen and skip the list.
  useEffect(() => { navigation.setOptions({ gestureEnabled: !open }); }, [navigation, open]);
  // Android's own back button returns to the list too, instead of leaving the screen.
  useEffect(() => {
    if (!open || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { backToList(); return true; });
    return () => sub.remove();
  });
  const saveAll = () => {
    const left = batch!.items.filter((x) => {
      const now = useApp.getState();
      if (!x.on || draftProblem(x.draft, now.engine)) return x.on;
      now.saveOwn(buildRecipe(x.draft, now.engine, `own_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`));
      return false;
    });
    setBatch(left.length ? { items: left } : null);
    if (left.length) setNote(`Saved the rest. ${left.length === 1 ? 'This one needs' : 'These need'} something first.`);
    else navigation.navigate('Home', { screen: 'Saved' });
  };
  const howMany = (
    <View style={{ gap: space.s }}>
      <Text kind="strong">How many recipes are in it?</Text>
      <View style={s.wrap}>{counts.map(([c, label]) => <Chip key={c} label={label} on={count === c} onPress={() => setCount(c)} />)}</View>
    </View>
  );
  const getLabel = count === 'several' ? 'Get the recipes' : 'Get the recipe';
  const chosen = batch?.items.filter((x) => x.on) ?? [];
  const ready = chosen.filter((x) => !draftProblem(x.draft, engine)).length;

  const save = () => {
    const wrong = draftProblem(draft, engine);
    if (wrong) { setProblem(wrong); return; }
    if (open && batch) { closeOne({ ...batch, items: batch.items.map((x, i) => (i === open.at ? { draft, on: true } : x)) }); return; }
    const id = editing?.recipe.id ?? `own_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    saveOwn(buildRecipe(draft, engine, id));
    if (editing) { navigation.goBack(); return; }
    setDraft(emptyDraft, true);
    navigation.replace('Recipe', { id });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.head, { paddingTop: insets.top + space.s }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <IconButton icon="back" label="Back" tint={color.onHeader} onPress={() => (open ? backToList() : navigation.goBack())} />
          <Text kind="title" tint={color.onHeader} style={{ fontSize: 28, lineHeight: 34, flex: 1 }}>{editing || open ? 'Edit recipe' : 'Add a recipe'}</Text>
        </View>
        {!editing && !open && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.m }}>
            {offered.map((w) => <Chip dark key={w} label={ways[w]} on={way === w || (w === 'photo' && way === 'several') || (w === 'link' && way === 'list')} onPress={() => { if (open) closeOne(batch); go(w === 'photo' && batch && way !== 'photo' ? 'several' : w); }} />)}
          </ScrollView>
        )}
      </View>

      <ScrollView key={way} keyboardShouldPersistTaps="handled" contentContainerStyle={{ ...page, padding: space.l, gap: space.l, paddingBottom: space.xl }}>
        {way === 'photo' && (
          <>
            <View style={{ gap: space.xs }}>
              <Text kind="heading">Show us the recipe</Text>
              <Text tint={color.muted}>A screenshot, a cookbook page, or a video with the recipe written on screen. It’s read on your {Platform.OS === 'web' ? 'device' : 'phone'} and never uploaded.</Text>
              {rtl() && <Text tint={color.muted}>Pictures are read in Latin letters only. Paste an Arabic recipe under Text.</Text>}
            </View>
            {media.length > 0 && (
              <View style={s.wrap}>
                {media.map((m, i) => (
                  <View key={m.uri}>
                    {m.video
                      ? <View style={[s.thumb, s.film]}><Glyph name="film" size={36} tint={color.accent} /><Text kind="small">Video</Text></View>
                      : <Image source={{ uri: m.uri }} accessibilityLabel={tr(`Picture ${i + 1}`)} style={s.thumb} resizeMode="cover" />}
                    <IconButton icon="close" label={m.video ? 'Remove video' : `Remove picture ${i + 1}`} onPress={() => setMedia(media.filter((x) => x !== m))} style={s.remove} />
                  </View>
                ))}
              </View>
            )}
            {!reading && media.length > 0 && howMany}
            {!reading && media.length > 0 && <Button label={getLabel} onPress={() => read({ kind: 'media', media, link: post })} />}
            {post !== '' && media.length > 0 && !reading && (
              <View style={s.kept}>
                <Text kind="small" style={{ flex: 1 }}>Your Instagram link will be saved with this recipe.</Text>
                <Button tone="plain" label="Leave it out" onPress={() => setUrl('')} />
              </View>
            )}
            {!reading && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
                <BigButton icon="camera" label="Take a photo" onPress={() => pickFrom(takePhoto)} />
                <BigButton icon="photo" label={media.length ? 'Add from library' : 'Choose from library'} onPress={() => pickFrom(choose)} />
              </View>
            )}
          </>
        )}
        {way === 'text' && (
          <>
            <Field label="Recipe text" hint="Paste it from anywhere, in English, French or Arabic." multiline value={text} onChangeText={setText} style={{ minHeight: 240 }} />
            {!reading && howMany}
            {!reading && <Button label={getLabel} disabled={text.trim().length < 20 && !splitShared(text).url} onPress={readText} />}
          </>
        )}
        {way === 'link' && (
          <>
            <Field label="Link to the recipe" hint="TikTok, Instagram, Pinterest or any recipe website. Paste it and the app starts reading." value={url} onChangeText={typeLink} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" inputMode="url" />
            {post !== '' && (
              <View style={s.guide}>
                <View style={{ gap: space.xs }}>
                  <Text kind="strong">Get it with a screenshot</Text>
                  <Text>Instagram doesn’t share captions with other apps, but your {Platform.OS === 'web' ? 'device' : 'phone'} can read them from a picture.</Text>
                </View>
                {['Open the post and tap “more” to show the whole caption.', 'Take a screenshot. If the caption is long, scroll and take another.', 'Come back and add them here, or share them to Muss Kuba.'].map((t, i) => (
                  <View key={t} style={{ flexDirection: 'row', gap: space.s }}><Text kind="strong">{i + 1}.</Text><Text style={{ flex: 1 }}>{t}</Text></View>
                ))}
                <Button icon="photo" label="Add screenshots" onPress={() => pickFrom(choose)} />
                <Button tone="plain" label="Open the post" onPress={() => { Linking.openURL(post).catch(() => setError('Instagram couldn’t be opened. Open the post yourself, then come back.')); }} />
              </View>
            )}
            {social && (
              <Field label={post ? 'Or paste the caption' : `Caption from ${social}`} hint={post ? 'In a browser, Instagram lets you select and copy it.' : `Optional, but it’s the surest way. ${site === 'pinterest' ? 'Copy the pin’s description' : `In ${social}, open the caption, copy it`} and paste it here.`} multiline value={caption} onChangeText={(t) => { setCaption(t); setError(null); }} style={{ minHeight: 110 }} />
            )}
            {!reading && (!post || caption.trim() !== '') && howMany}
            {!reading && (!post || caption.trim() !== '') && <Button label={getLabel} disabled={!link} onPress={() => read({ kind: 'link', url: link!, caption: social ? caption.trim() : '' })} />}
          </>
        )}
        {reading && (
          <View style={s.reading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={color.accent} />
<Text style={{ flex: 1 }}>{way === 'list' && progress ? `Opened ${progress[0]} of ${progress[1]} recipes` : way === 'link' ? 'Opening the link.' : media.some((m) => m.video) ? `Reading the video${progress ? `, ${Math.round((progress[0] / progress[1]) * 100)}%` : ''}` : progress && progress[1] > 1 ? `Reading picture ${progress[0] + 1} of ${progress[1]}` : 'Reading the picture'}</Text>
            <Button tone="plain" label="Stop" onPress={() => { reading.abort(); setReading(null); }} />
          </View>
        )}
        {error !== null && error !== '' && (
          <View style={s.error} accessibilityLiveRegion="assertive">
            <Text>{error}</Text>
            {more && way === 'link' && <Button tone="plain" icon="photo" label="Add screenshots or a video" onPress={() => { setError(null); setWay('photo'); }} />}
          </View>
        )}
        {way === 'photo' && !reading && examples.length > 0 && (
          <View style={s.examples}>
            <View>
              <Text kind="strong">Try it with a sample</Text>
              <Text kind="small">Pick one, then tap “Get the recipe”. The text is really read from the picture, here on your device.</Text>
            </View>
            <View style={s.wrap}>{examples.map((x) => <Chip key={x.label} label={x.label} on={false} onPress={() => { setMedia([]); openExample(x).then(add, fail); }} />)}</View>
          </View>
        )}

        {way === 'list' && !reading && listed.length > 0 && (
          <>
            <View style={{ gap: space.xs }}>
              <Text kind="heading">{`${listed.length} recipes on this page`}</Text>
              <Text tint={color.muted}>The page only names them. Pick the ones you want, and the app opens each one’s own page.</Text>
            </View>
            <View style={s.wrap}>
              <Chip label="All" on={listed.every((x) => x.on)} onPress={() => setListed(listed.map((x) => ({ ...x, on: true })))} />
              <Chip label="None" on={listed.every((x) => !x.on)} onPress={() => setListed(listed.map((x) => ({ ...x, on: false })))} />
            </View>
            {listed.map((x, i) => (
              <Pressable key={x.url} accessibilityRole="checkbox" accessibilityState={{ checked: x.on }} accessibilityLabel={x.title} onPress={() => setListed(listed.map((y, k) => (k === i ? { ...y, on: !y.on } : y)))} style={[s.one, { minHeight: 56 }]}>
                <View style={[s.box, x.on && { backgroundColor: color.button, borderColor: color.button }]}>{x.on && <Glyph name="check" size={18} tint={color.onButton} />}</View>
                <Text raw kind="strong" style={{ flex: 1 }}>{theirs(x.title)}</Text>
              </Pressable>
            ))}
          </>
        )}
        {way === 'several' && batch && (
          <>
            <View style={{ gap: space.xs }}>
              <Text kind="heading">{batch.items.length} {batch.items.length === 1 ? 'recipe' : 'recipes'} {note ? 'left' : 'found'}</Text>
              <Text tint={color.muted}>Each one is saved as its own recipe. Untick any you don’t want, or tap Edit to check one.</Text>
            </View>
            {note && <Text style={s.note}>{note}</Text>}
            {unread.length > 0 && <Text style={s.note}>{`Couldn’t read ${joinWords(unread.map((x) => `“${x.title}”`))}.`}</Text>}
            {batch.items.map((x, i) => {
              const wrong = draftProblem(x.draft, engine);
              const [things, todo] = [draftLines(x.draft, engine).length, stepLines(x.draft.steps).length];
              return (
                <View key={i} style={[s.one, !x.on && { opacity: 0.55 }]}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: x.on }} accessibilityLabel={x.draft.title || tr(`Recipe ${i + 1}`)} onPress={() => setBatch({ ...batch, items: batch.items.map((y, k) => (k === i ? { ...y, on: !y.on } : y)) })} style={s.pick}>
                    <View style={[s.box, x.on && { backgroundColor: color.button, borderColor: color.button }]}>{x.on && <Glyph name="check" size={18} tint={color.onButton} />}</View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text raw kind="strong">{x.draft.title || tr('No name yet')}</Text>
                      <Text kind="small" tint={color.muted}>{things} {things === 1 ? 'ingredient' : 'ingredients'}, {todo} {todo === 1 ? 'step' : 'steps'}</Text>
                      {x.guessed && !wrong && <Text kind="small" tint={color.muted}>No steps were written, so we added “Mix everything together”.</Text>}
                      {[...doubtful(x.draft), ...strange(x.draft)].length > 0 && <Text kind="small" tint={color.amber}>Check {joinWords([...doubtful(x.draft), ...strange(x.draft)].map((u) => `“${u}”`))}.</Text>}
                      {wrong && <Text kind="small" tint={color.tomato}>{wrong}</Text>}
                    </View>
                  </Pressable>
                  <Button tone="plain" label="Edit" onPress={() => openOne(i)} />
                </View>
              );
            })}
            {batch.whole && <Button tone="plain" label="Keep it as one recipe" onPress={() => { const one = batch.whole!; setBatch(null); show(one); }} />}
            <Button tone="plain" label="Discard these" onPress={() => { setBatch(null); setNote(null); setWay('photo'); }} />
          </>
        )}

        {way === 'form' && (
          <>
            {note && <Text style={s.note}>{note}</Text>}
            {last && !open && !editing && !reading && !isEmpty(draft) && <Button tone="plain" label="This is more than one recipe" onPress={() => sortAgain('several')} />}
            {previous && <Button tone="plain" label="Bring back what I had before" onPress={() => { known(previous); setDraft(previous); setPrevious(null); setNote(null); }} />}
            <Field label="Name" value={draft.title} onChangeText={(title) => change({ title })} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
              <View style={{ flexGrow: 1, flexBasis: 150 }}><NumberField label="Minutes" noun="minutes" max={1440} start={30} step={5} value={draft.minutes} onChange={(minutes) => change({ minutes })} /></View>
              <View style={{ flexGrow: 1, flexBasis: 150 }}><NumberField label="Servings" noun="servings" max={12} start={2} value={draft.servings} onChange={(servings) => change({ servings })} /></View>
            </View>
            {video && (
              <View style={{ gap: space.xs, alignItems: 'flex-start' }}>
                <Text kind="strong">The page’s video is kept with the recipe.</Text>
                {video.title !== '' && <Text raw>{theirs(video.title)}</Text>}
                <Text kind="small" tint={color.muted}>{videoFacts(video)}</Text>
                <Button tone="plain" label="Remove video" onPress={() => { const { video: _, ...rest } = draft; setProblem(null); setDraft(rest); }} />
              </View>
            )}
            <Field label="Ingredients" hint="One per line, like “200 g flour”. Write “1 chopped onion” and the chopping is added to the steps." multiline onBlur={syncPrep} value={draft.ingredients} onChangeText={(ingredients) => change({ ingredients })} style={{ minHeight: 170 }} />
            <View style={{ gap: space.s }}>
              <Text kind="small" tint={color.muted}>Add a section. What you type under it belongs to it.</Text>
              <View style={s.wrap}>{PARTS.map((p) => <Chip key={p} label={p} on={false} onPress={() => addPart(p)} />)}</View>
            </View>
            {lines.length > 0 && (
              <View style={{ gap: space.s }}>
                <Text kind="small" tint={color.muted}>Muss Kuba reads this as:</Text>
                {parts.map((part, i) => (
                <View key={i} style={{ gap: 6 }}>
                {part.name !== '' && <Text kind="small" tint={color.accent} style={{ fontFamily: font.bold }}>{part.name}</Text>}
                <View style={s.wrap}>
                  {part.lines.map((l) => (
                    <View key={l.ingredient.id} style={[s.read, l.isNew && { backgroundColor: color.tint }]}>
                      {l.isNew ? <FoodIcon icon={suggestIcon(l.ingredient.name, l.ingredient.traits)} size={24} /> : <Food id={l.ingredient.id} size={24} />}
                      <Text kind="small">{`${formatAmount({ ...l, exact: true })} ${partOf(l.name) && !l.from ? l.name.toLowerCase() : amountName(engine, { ...l, exact: true, id: l.ingredient.id }, l.ingredient)}`.trim()}{l.isNew ? ' (new)' : ''}</Text>
                    </View>
                  ))}
                </View>
                </View>
                ))}
              </View>
            )}
            {strangers.some((x) => x.like) && (
              <View style={s.strangers}>
                <Text kind="small">New in the app. If you don’t have one of these, the closest food in your kitchen is used instead.</Text>
                {strangers.filter((x) => x.like).map(({ l, like }) => (
                  <View key={l.ingredient.id} style={s.stranger}>
                    <FoodIcon icon={suggestIcon(l.ingredient.name, l.ingredient.traits)} size={30} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text raw kind="strong">{l.ingredient.name}</Text>
                      <Text kind="small" tint={color.muted}>{`Like ${like!.name}`}</Text>
                    </View>
                    <Button tone="plain" label={`Use ${like!.name}`} onPress={() => useInstead(l.name, like!.one)} />
                  </View>
                ))}
              </View>
            )}
            {draft.water !== undefined && <Field label="Water" hint="It comes from the tap, so it isn’t counted as an ingredient." value={draft.water} onChangeText={(water) => change({ water })} multiline />}
            {merged.length > 0 && (
              <View style={s.merged}>
                {merged.map((l) => (
                  <Text key={l.ingredient.id} kind="small">{[
                    l.from!.length - (l.left?.length ?? 0) > 1 && `Merged: ${joinWords(l.from!.filter((x) => !l.left?.includes(x)).map((x) => `“${x}”`))} into ${l.approx ? 'about ' : ''}${`${formatAmount(l)} ${amountName(engine, { ...l, id: l.ingredient.id }, l.ingredient)}`.trim()}.`,
                    l.left && `Couldn’t add ${joinWords(l.left.map((x) => `“${x}”`))}, so change one of the units.`,
                  ].filter(Boolean).join(' ')}</Text>
                ))}
              </View>
            )}
            {addedNow.length > 0 && <Text style={s.note}>Added because the steps mention {addedNow.length > 1 ? 'them' : 'it'}: {joinWords(addedNow.map((f) => f.line))}. {addedNow.some((f) => !/^[\d¼½¾⅓⅔⅛]/.test(f.line)) ? 'Write the amounts in front if you know them, or delete' : 'Delete'} what doesn’t belong.</Text>}
            {doubtful(draft).length > 0 && (
              <View style={{ gap: space.m }}>
                <Text tint={color.amber}>These amounts were hard to read. Tap the right one:</Text>
                {doubtful(draft).map((u) => (
                  <View key={u} style={{ gap: space.s }}>
                    <Text raw kind="strong">{u}</Text>
                    <View style={s.wrap}>
                      {/^\S+\s+(?:cup|tbsp|tsp)/i.test(u) && ['¼', '⅓', '½', '¾', '1'].filter((f) => !u.startsWith(`${f} `)).map((f) => <Chip key={f} label={f} on={false} onPress={() => settle(u, u.replace(/^\S+/, f))} />)}
                      <Chip label={`${/^\S+\s+(?:cup|tbsp|tsp)/i.test(u) ? `${u.split(' ')[0]} is right` : 'It’s right'}`} on={false} onPress={() => settle(u, u)} />
                    </View>
                  </View>
                ))}
              </View>
            )}
            {flagged.length > 0 && <Text tint={color.tomato}>Contains pork or alcohol: {joinWords(flagged.map((l) => l.name))}. Change it above and in the steps if you want something else.</Text>}
            {against.length > 0 && <Text tint={color.tomato}>Doesn’t fit your preferences: {joinWords(against.map((l) => l.name))}. Muss Kuba will look for a swap.</Text>}
            {strange(draft).length > 0 && (
              <View style={{ gap: space.m }}>
                <Text tint={color.amber}>These lines may not be part of the recipe:</Text>
                {strange(draft).map((o) => (
                  <View key={o} style={{ gap: space.s }}>
                    <Text raw kind="strong">{o}</Text>
                    <View style={s.wrap}>
                      <Chip label="Keep" on={false} onPress={() => setOdd(odd.filter((x) => x !== o))} />
                      <Chip label="Delete" on={false} onPress={() => change({ ingredients: without(draft.ingredients, [o]), steps: without(draft.steps, [o]) })} />
                    </View>
                  </View>
                ))}
              </View>
            )}
            <Field label="Steps" hint="One per line. Leave amounts out, since they’re shown beside each step. A time like “10 minutes” becomes a timer." multiline value={draft.steps} onBlur={fillNow} onChangeText={(t) => change({ steps: t })} style={{ minHeight: 220 }} />
            {missed.length > 0 && (
              <View style={{ gap: space.s }}>
                <Text kind="small" tint={color.muted}>The steps also mention {joinWords(missed.map((i) => i.one))}.</Text>
                <Button tone="plain" label={`Add ${missed.length > 1 ? 'them' : 'it'} to the ingredients`} onPress={() => { refused.current = []; const { draft: d } = fill(draft); change({ ingredients: d.ingredients }); }} />
              </View>
            )}
            {stale.length > 0 && <Text tint={color.amber}>The steps still mention {joinWords(stale)}, which isn’t in the ingredients.</Text>}
            {steps > 0 && <Text kind="small" tint={color.muted}>{steps} {steps === 1 ? 'step' : 'steps'}</Text>}
            {!details && <Button tone="plain" label="Add cuisine and meal type" onPress={() => setDetails(true)} />}
            {details && <><View style={{ gap: space.s }}>
              <Text kind="strong">Cuisine</Text>
              <View style={s.wrap}>{cuisines.map((c) => <Chip key={c} label={c} on={draft.cuisine === c} onPress={() => change({ cuisine: c })} />)}</View>
            </View>
            <View style={{ gap: space.s }}>
              <View><Text kind="strong">Meal type</Text><Text kind="small" tint={color.muted}>Pick as many as fit.</Text></View>
              <View style={s.wrap}>{mealTypes.map((m) => <Chip multi key={m} label={m} on={(draft.meals ?? []).includes(m)} onPress={() => change({ meals: mealTypes.filter((x) => (draft.meals ?? []).includes(x) !== (x === m)) })} />)}</View>
            </View></>}
            {!editing && !open && !isEmpty(draft) && <Button tone="plain" label="Clear the form" onPress={() => { known(emptyDraft); setDraft(emptyDraft, true); setNote(null); setProblem(null); setFilled([]); setLast(null); refused.current = []; }} />}
          </>
        )}
      </ScrollView>

      {way === 'list' && !reading && (
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
          <Button label={`Get ${picked.length} ${picked.length === 1 ? 'recipe' : 'recipes'}`} disabled={!picked.length} onPress={() => read({ kind: 'links', links: picked.map(({ title, url: at }) => ({ title, url: at })) })} />
        </View>
      )}
      {way === 'several' && batch && (
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
          <Button label={`Save ${ready} ${ready === 1 ? 'recipe' : 'recipes'}`} disabled={!ready} onPress={saveAll} />
        </View>
      )}
      {way === 'form' && (
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, space.m) }]}>
          {problem && <Text tint={color.tomato} accessibilityLiveRegion="assertive">{problem}</Text>}
          <Button label={open ? 'Done' : 'Save recipe'} onPress={save} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((color) => ({
  head: { backgroundColor: color.header, paddingHorizontal: space.s, paddingBottom: space.m, gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  input: { width: '100%', minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: color.outline, paddingHorizontal: 14, paddingVertical: 11, fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.ink, backgroundColor: color.surface },
  big: { flexGrow: 1, flexBasis: 140, minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: space.s, padding: space.m, borderRadius: 20, backgroundColor: color.tint },
  film: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  error: { gap: space.m, borderRadius: 14, padding: space.m, backgroundColor: color.danger },
  examples: { gap: space.m, borderRadius: 20, padding: space.l, backgroundColor: color.panel },
  guide: { gap: space.m, borderRadius: 20, padding: space.l, backgroundColor: color.panel },
  kept: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
  area: { textAlignVertical: 'top' },
  thumb: { width: 104, height: 140, borderRadius: 12, backgroundColor: color.panel },
  remove: { position: 'absolute', end: 2, top: 2, backgroundColor: color.surface },
  reading: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.panel, borderRadius: 16, padding: space.m },
  note: { backgroundColor: color.panel, borderRadius: 14, padding: space.m, overflow: 'hidden' },
  one: { flexDirection: 'row', alignItems: 'center', gap: space.m, borderRadius: 20, padding: space.m, backgroundColor: color.panel },
  pick: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.m },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  strangers: { gap: space.m, borderRadius: 20, padding: space.m, backgroundColor: color.panel },
  stranger: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  merged: { gap: 4, borderRadius: 14, padding: space.m, backgroundColor: color.tint },
  read: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.panel, borderRadius: 18, paddingStart: 6, paddingEnd: 12, minHeight: 36 },
  foot: { gap: space.s, paddingHorizontal: space.l, paddingTop: space.m, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
}));
