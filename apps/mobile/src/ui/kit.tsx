import type { ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, Text as RNText, TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glyph, type GlyphName } from './art';
import { makeStyles, useColor } from './scheme';
import { drawnScale, useFontScale } from './system';
import { arabic, font, space } from './theme';
import { rtl, tr } from '../i18n/tr';

const type = StyleSheet.create({
  title: { fontFamily: font.heavy, fontSize: 34, lineHeight: 37, letterSpacing: -0.6 },
  heading: { fontFamily: font.bold, fontSize: 21, lineHeight: 26 },
  strong: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 19 },
});

/** Text follows the phone's setting up to twice the size. What is large to begin with grows less, so its words still fit on a line. */
const cap: Record<keyof typeof type, number> = { title: 1.3, heading: 1.6, strong: 2, body: 2, small: 2 };

/** Everything the app says goes through here, so this is where it is translated. Text in pieces is one sentence, unless a piece is drawn differently. */
function translated(children: ReactNode): ReactNode {
  if (typeof children === 'string') return tr(children);
  if (!Array.isArray(children)) return children;
  const parts = children.filter((c) => c !== null && c !== undefined && typeof c !== 'boolean') as ReactNode[];
  return parts.every((c) => typeof c === 'string' || typeof c === 'number') ? tr(parts.join('')) : parts.map((c) => (typeof c === 'string' ? tr(c) : c));
}

/** `raw` is for someone's own words, and for answers that are English only. */
export function Text({ kind = 'body', tint, style, maxFontSizeMultiplier, raw, children, ...rest }: TextProps & { kind?: keyof typeof type; tint?: string; raw?: boolean }) {
  const color = useColor();
  const most = maxFontSizeMultiplier ?? cap[kind];
  const k = drawnScale(useFontScale(), most);
  const flat = StyleSheet.flatten([type[kind], { color: tint ?? color.ink }, style]) ?? type[kind];
  // The app's own font has no Arabic letters.
  const all = rtl() && flat.fontFamily ? { ...flat, fontFamily: arabic[flat.fontFamily] ?? flat.fontFamily } : flat;
  return (
    <RNText accessibilityRole={kind === 'title' || kind === 'heading' ? 'header' : undefined} maxFontSizeMultiplier={most} {...rest}
      style={k === 1 ? all : { ...all, fontSize: all.fontSize! * k, ...(all.lineHeight ? { lineHeight: all.lineHeight * k } : {}) }}>{raw ? children : translated(children)}</RNText>
  );
}

/** A field to type in. In Arabic it starts on the right, also while it is empty. */
export function Input({ style, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  return <TextInput {...rest} style={rtl() ? [style, { fontFamily: arabic[font.regular], textAlign: 'right' }] : style} />;
}

export function Header({ title, action, children, onTitle }: { title: string; action?: ReactNode; children?: ReactNode; /** Tells how tall the title row is. */ onTitle?: (height: number) => void }) {
  const color = useColor();
  const s = useStyles();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: top + space.l }]}>
      <View onLayout={onTitle && ((e) => onTitle(e.nativeEvent.layout.height))} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Text kind="title" tint={color.onHeader} style={{ flex: 1, minWidth: 0 }}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Button({ label, onPress, tone = 'cobalt', icon, style, disabled }: {
  label: string; onPress: () => void; tone?: 'cobalt' | 'butter' | 'plain' | 'danger'; icon?: GlyphName; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const color = useColor();
  const s = useStyles();
  const ink = tone === 'cobalt' ? color.onButton : tone === 'butter' ? color.onButter : tone === 'danger' ? color.tomato : color.accent;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled: !!disabled }} onPress={onPress}
      style={({ pressed }) => [s.button, tone === 'cobalt' && s.cobalt, tone === 'butter' && s.butter, tone === 'plain' && s.plain, tone === 'danger' && s.danger, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 }, style]}>
      {icon && <Glyph name={icon} size={20} tint={ink} />}
      <Text kind="strong" tint={ink} style={{ flexShrink: 1, textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, tint, filled, style, disabled }: {
  icon: GlyphName; label: string; onPress: () => void; tint?: string; filled?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const s = useStyles();
  return (
  <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.icon, (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 }, style]}>
    <Glyph name={icon} tint={tint} filled={!!filled} />
  </Pressable>
);
}

export function Chip({ label, on, onPress, dark = false, multi = false }: { label: string; on: boolean; onPress: () => void; dark?: boolean; multi?: boolean }) {
  const color = useColor();
  const s = useStyles();
  const off = dark ? s.chipDark : s.chipLight;
  return (
    <Pressable accessibilityRole={multi ? 'checkbox' : 'button'} accessibilityState={multi ? { checked: on } : { selected: on }} onPress={onPress} style={[s.chip, on ? s.chipOn : off]}>
      <Text kind="small" tint={on ? color.onButter : dark ? color.onHeader : color.ink} style={{ fontFamily: font.medium, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 1, max = 12, unit }: { value: number; onChange: (n: number) => void; min?: number; max?: number; unit: [string, string] }) {
  const s = useStyles();
  return (
    <View style={s.stepper}>
      <IconButton icon="minus" label="Fewer servings" disabled={value <= min} onPress={() => onChange(value - 1)} style={s.step} />
      <Text kind="strong" accessibilityLiveRegion="polite" style={{ minWidth: 96, textAlign: 'center' }}>{value} {unit[value === 1 ? 0 : 1]}</Text>
      <IconButton icon="plus" label="More servings" disabled={value >= max} onPress={() => onChange(value + 1)} style={s.step} />
    </View>
  );
}

/** A number with arrows on both sides. It can be typed too. `step` counts in fives from 30: 35, 40. */
export function NumberField({ label, noun, value, onChange, min = 1, max, start, step = 1 }: {
  label: string; noun: string; value: string; onChange: (v: string) => void; min?: number; max: number; start: number; step?: number;
}) {
  const color = useColor();
  const s = useStyles();
  const n = Math.round(Number(value.replace(',', '.')));
  const known = value.trim() !== '' && Number.isFinite(n) && n >= min;
  const move = (up: boolean) => onChange(String(known ? Math.min(max, Math.max(min, up ? (Math.floor(n / step) + 1) * step : (Math.ceil(n / step) - 1) * step)) : start));
  const arrow = (up: boolean, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(`${up ? 'More' : 'Fewer'} ${noun}`)} accessibilityState={{ disabled: off }} disabled={off} onPress={() => move(up)}
      style={({ pressed }) => [s.arrow, pressed && { backgroundColor: color.tint }, off && { opacity: 0.35 }]}>
      <View style={{ transform: [{ rotate: up ? '90deg' : '-90deg' }] }}><Glyph name="back" fixed size={22} tint={color.accent} /></View>
    </Pressable>
  );
  return (
    <View style={{ gap: 6, flexGrow: 1 }}>
      <Text kind="strong">{label}</Text>
      <View style={s.number}>
        {arrow(false, known && n <= min)}
        <TextInput accessibilityLabel={tr(label)} inputMode="numeric" selectTextOnFocus value={value} onChangeText={onChange} style={s.count}
          onKeyPress={(e) => { const { key } = e.nativeEvent; if (key === 'ArrowUp' || key === 'ArrowDown') { e.preventDefault?.(); move(key === 'ArrowUp'); } }} />
        {arrow(true, known && n >= max)}
      </View>
    </View>
  );
}

/** Opens the "Add a recipe" form from any header. */
export function AddButton({ onPress }: { onPress: () => void }) {
  return <IconButton icon="plus" label="Add a recipe" tint={useColor().onHeader} onPress={onPress} />;
}

/** Opens the offline helper from any header. */
export function ChatButton({ onPress }: { onPress: () => void }) {
  const color = useColor();
  return <IconButton icon="chat" label="Ask the kitchen helper" tint={color.onHeader} onPress={onPress} />;
}

/** Secondary text. */
export function Muted(props: TextProps & { kind?: keyof typeof type }) {
  return <Text tint={useColor().muted} {...props} />;
}

export const Empty = ({ title, text, action }: { title: string; text: string; action?: ReactNode }) => (
  <View style={{ padding: space.xl, gap: space.m, alignItems: 'flex-start' }}>
    <Text kind="heading">{title}</Text>
    <Muted>{text}</Muted>
    {action}
  </View>
);

const useStyles = makeStyles((color) => ({
  header: { backgroundColor: color.header, paddingHorizontal: space.l, paddingBottom: space.l, gap: space.m },
  button: { minHeight: 50, paddingHorizontal: 22, paddingVertical: 8, maxWidth: '100%', borderRadius: 25, flexDirection: 'row', gap: space.s, alignItems: 'center', justifyContent: 'center' },
  cobalt: { backgroundColor: color.button },
  butter: { backgroundColor: color.butter },
  plain: { backgroundColor: color.surface, borderWidth: 2, borderColor: color.accent },
  danger: { backgroundColor: color.surface, borderWidth: 2, borderColor: color.tomato },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 48, minWidth: 48, maxWidth: '100%', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 24, justifyContent: 'center', borderWidth: 2 },
  chipOn: { backgroundColor: color.butter, borderColor: color.butter },
  chipLight: { backgroundColor: color.surface, borderColor: color.outline },
  chipDark: { backgroundColor: 'transparent', borderColor: color.onHeaderLine },
  number: { flexDirection: 'row', alignItems: 'center', minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: color.outline, backgroundColor: color.surface, overflow: 'hidden' },
  arrow: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  count: { flex: 1, minWidth: 48, minHeight: 48, paddingVertical: 9, textAlign: 'center', fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.ink, backgroundColor: color.surface },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { backgroundColor: color.panel },
}));
