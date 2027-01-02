import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { languageOfText, type Amount, type Lang, type Recipe, type ResolvedRecipe, type ResolvedStep } from '@musskuba/core';
import { amountName, useApp } from '../data/store';
import { translators } from '../data/translate';
import { wanted, type Piece } from '../data/translations';
import { language, own, sayIn } from '../i18n/tr';
import { Button, Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { space } from './theme';

const NAMES: Record<Lang, string> = { en: 'English', fr: 'Français', ar: 'العربية' };
/** What a recipe is written in. The app's own are in English. */
const languageOf = (r: Recipe): Lang | null => (r.custom ? languageOfText([r.title, ...r.steps.map((s) => s.text.replace(/\{\w+[^=}]*(?:=([^}]*))?\}/g, '$1'))].join('. ')) : 'en');

/**
 * A recipe in the language someone chose for it. Only what is drawn changes: amounts, timers, swaps and allergy rules keep using the original.
 * A swap or another number of servings makes new sentences, and those are translated as they appear.
 */
export function useTranslation(recipe: Recipe | undefined, dish: ResolvedRecipe | undefined, steps: ResolvedStep[]) {
  const { engine, translations, addTranslated } = useApp();
  const from = useMemo(() => (recipe ? languageOf(recipe) : null), [recipe]);
  const saved = recipe && translations[recipe.id];
  const lang = from && saved?.on && saved.to !== from ? saved.to : null;
  const texts = lang ? saved!.texts[lang] : undefined;

  const missing = useMemo((): Piece[] => {
    if (!lang || !from || !recipe || !dish) return [];
    const foods = dish.lines.flatMap((l) => [{ id: l.line.id, qty: l.line.qty, unit: l.line.unit }, ...l.amounts]).filter((a) => engine.ingredient(a.id).custom).map((a) => amountName(engine, a));
    return wanted([
      ...[...(recipe.custom ? [recipe.title] : []), ...foods, ...(recipe.parts ?? []).map((p) => p.name).filter(Boolean), ...steps.flatMap((s) => [s.text, ...(s.part ? [s.part] : []), ...(s.tasks ?? [])])].map((text) => ({ text, from })),
      // The app's advice about a swap is always in English.
      ...steps.flatMap((s) => s.notes).map((text) => ({ text, from: 'en' as const })),
    ], texts, lang);
  }, [lang, from, recipe, dish, steps, engine, texts]);

  const focused = useIsFocused();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = missing.map((p) => p.text).join('\n');
  useEffect(() => {
    const phone = lang && missing.length && focused && !failed ? translators() : null;
    if (!phone) return;
    let stopped = false;
    const done: Record<string, string> = {};
    setWorking(true);
    phone.all(missing, lang!, (a, b) => { done[a] = b; }, () => stopped)
      .catch((e) => { console.error('Translating failed', e); if (!stopped) setFailed(true); })
      .finally(() => { if (Object.keys(done).length) addTranslated(recipe!.id, lang!, done); if (!stopped) setWorking(false); });
    return () => { stopped = true; setWorking(false); };
  }, [lang, key, focused, failed]);

  const say = (text: string) => texts?.[text] ?? text;
  return {
    from, lang, working, failed, retry: useCallback(() => setFailed(false), []),
    /** A step, a note or a title, or the original while there is no translation. */
    say,
    /** What the app itself writes, such as "2 tbsp oil". To be drawn with `raw` when `lang` is set. */
    line: (text: string) => (lang ? own(sayIn(lang)(text)) : text),
    name: (a: Amount) => say(amountName(engine, a)),
    title: recipe ? (lang && !recipe.custom ? own(sayIn(lang)(recipe.title)) : say(recipe.title)) : '',
    /** Steps that came back with another amount, and so were left alone. */
    kept: !!texts && steps.some((s) => texts[s.text] === s.text),
  };
}
export type Reading = ReturnType<typeof useTranslation>;

/** The button, the one question before a download, and the way back to the original. */
export function TranslateCard({ recipe, reading }: { recipe: Recipe; reading: Reading }) {
  const color = useColor();
  const s = useStyles();
  const { translations, showIn } = useApp();
  const saved = translations[recipe.id];
  const { from, lang, working, failed } = reading;
  const [step, setStep] = useState<{ is: 'rest' | 'choose' } | { is: 'ask'; to: Lang; size: number } | { is: 'load' | 'failed'; to: Lang }>({ is: 'rest' });
  // An answer that comes after "Cancel", or after the screen is gone, is nobody's any more.
  const turn = useRef(0);
  useEffect(() => () => { turn.current += 1; }, []);
  const phone = useMemo(translators, []);
  if (!from || (!phone && !saved)) return null;

  const show = (to: Lang) => { setStep({ is: 'rest' }); reading.retry(); showIn(recipe.id, { to, on: true }); };
  const pick = async (to: Lang) => {
    const mine = ++turn.current;
    try {
      const need = await phone!.missing(from, to);
      if (mine !== turn.current) return;
      if (need.length) setStep({ is: 'ask', to, size: need.length * 30 }); else show(to);
    } catch { if (mine === turn.current) setStep({ is: 'failed', to }); }
  };
  const load = async (to: Lang) => {
    const mine = ++turn.current;
    setStep({ is: 'load', to });
    try { await phone!.download(from, to); if (mine === turn.current) show(to); } catch { if (mine === turn.current) setStep({ is: 'failed', to }); }
  };
  const stop = () => { turn.current += 1; setStep({ is: 'rest' }); };
  const others = (['en', 'fr', 'ar'] as const).filter((l) => l !== from).sort((a, b) => Number(b === language()) - Number(a === language()));

  return (
    <View style={s.card}>
      {step.is === 'choose' ? (
        <>
          <Text kind="strong">Translate into</Text>
          <View style={s.row}>{others.map((l) => <Button key={l} tone="plain" label={NAMES[l]} onPress={() => pick(l)} />)}</View>
        </>
      ) : step.is === 'ask' ? (
        <>
          <Text>{`This needs a one-time download of about ${step.size} MB. Without Wi-Fi it uses mobile data. After that, translating works offline.`}</Text>
          <View style={s.row}><Button tone="plain" label="Download" onPress={() => load(step.to)} /><Button tone="plain" label="Not now" onPress={stop} /></View>
        </>
      ) : step.is === 'load' ? (
        <>
          <Text accessibilityLiveRegion="polite">Downloading. This can take a few minutes.</Text>
          <View style={s.row}><Button tone="plain" label="Cancel" onPress={stop} /></View>
        </>
      ) : step.is === 'failed' || (lang && failed) ? (
        <>
          <Text accessibilityLiveRegion="polite" tint={color.amber}>The translation didn’t work. Check your connection and the free space on this phone.</Text>
          <View style={s.row}><Button tone="plain" label="Try again" onPress={() => { void pick(step.is === 'failed' ? step.to : lang!); }} /><Button tone="plain" label="Show original" onPress={() => { stop(); if (saved) showIn(recipe.id, { to: saved.to, on: false }); }} /></View>
        </>
      ) : lang ? (
        <>
          {working ? <Text accessibilityLiveRegion="polite">Translating…</Text> : <Credit />}
          {reading.kept && !working && <Text kind="small" tint={color.amber}>Some steps stay in the original language, because an amount got lost in translation.</Text>}
          <View style={s.row}><Button tone="plain" label="Show original" onPress={() => showIn(recipe.id, { to: lang, on: false })} /></View>
        </>
      ) : (
        <View style={s.row}>
          {saved && saved.to !== from && <Button tone="plain" label="Show translation" onPress={() => showIn(recipe.id, { to: saved.to, on: true })} />}
          {phone && <Button tone="plain" label="Translate with Google" onPress={() => setStep({ is: 'choose' })} />}
        </View>
      )}
    </View>
  );
}

/** Google asks to be named beside every translation. */
export function Credit() {
  const color = useColor();
  return <Text kind="small" tint={color.muted}>Translated by Google Translate. Machine translations can be wrong, and Google gives no guarantee for them.</Text>;
}

const useStyles = makeStyles(() => ({
  card: { paddingHorizontal: space.l, paddingBottom: space.m, gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, paddingTop: space.xs },
}));
