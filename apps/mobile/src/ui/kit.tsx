import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text as RNText, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glyph, type GlyphName } from './art';
import { color, font, space } from './theme';

const type = StyleSheet.create({
  title: { fontFamily: font.heavy, fontSize: 34, lineHeight: 37, letterSpacing: -0.6 },
  heading: { fontFamily: font.bold, fontSize: 21, lineHeight: 26 },
  strong: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 19 },
});

export const Text = ({ kind = 'body', tint = color.ink, style, ...rest }: TextProps & { kind?: keyof typeof type; tint?: string }) => (
  <RNText accessibilityRole={kind === 'title' || kind === 'heading' ? 'header' : undefined} maxFontSizeMultiplier={1.6} {...rest} style={[type[kind], { color: tint }, style]} />
);

export function Header({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: top + space.l }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Text kind="title" tint={color.enamel} style={{ flex: 1, minWidth: 0 }}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Button({ label, onPress, tone = 'cobalt', icon, style, disabled }: {
  label: string; onPress: () => void; tone?: 'cobalt' | 'butter' | 'plain'; icon?: GlyphName; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const ink = tone === 'cobalt' ? color.enamel : tone === 'butter' ? color.ink : color.cobalt;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled: !!disabled }} onPress={onPress}
      style={({ pressed }) => [s.button, tone === 'cobalt' && s.cobalt, tone === 'butter' && s.butter, tone === 'plain' && s.plain, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 }, style]}>
      {icon && <Glyph name={icon} size={20} tint={ink} />}
      <Text kind="strong" tint={ink}>{label}</Text>
    </Pressable>
  );
}

export const IconButton = ({ icon, label, onPress, tint = color.ink, filled, style, disabled }: {
  icon: GlyphName; label: string; onPress: () => void; tint?: string; filled?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.icon, (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 }, style]}>
    <Glyph name={icon} tint={tint} filled={!!filled} />
  </Pressable>
);

export function Chip({ label, on, onPress, dark = false, multi = false }: { label: string; on: boolean; onPress: () => void; dark?: boolean; multi?: boolean }) {
  const off = dark ? s.chipDark : s.chipLight;
  return (
    <Pressable accessibilityRole={multi ? 'checkbox' : 'button'} accessibilityState={multi ? { checked: on } : { selected: on }} onPress={onPress} style={[s.chip, on ? s.chipOn : off]}>
      <Text kind="small" tint={on || !dark ? color.ink : color.enamel} style={{ fontFamily: font.medium, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 1, max = 12, unit }: { value: number; onChange: (n: number) => void; min?: number; max?: number; unit: [string, string] }) {
  return (
    <View style={s.stepper}>
      <IconButton icon="minus" label="Fewer servings" disabled={value <= min} onPress={() => onChange(value - 1)} style={s.step} />
      <Text kind="strong" accessibilityLiveRegion="polite" style={{ minWidth: 96, textAlign: 'center' }}>{value} {unit[value === 1 ? 0 : 1]}</Text>
      <IconButton icon="plus" label="More servings" disabled={value >= max} onPress={() => onChange(value + 1)} style={s.step} />
    </View>
  );
}

/** Opens the "Add a recipe" form from any header. */
export const AddButton = ({ onPress }: { onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel="Add a recipe" onPress={onPress} style={({ pressed }) => [s.add, pressed && { opacity: 0.8 }]}>
    <Glyph name="plus" size={18} /><Text kind="small" style={{ fontFamily: font.bold, fontSize: 15 }}>Add recipe</Text>
  </Pressable>
);

export const Empty = ({ title, text, action }: { title: string; text: string; action?: ReactNode }) => (
  <View style={{ padding: space.xl, gap: space.m, alignItems: 'flex-start' }}>
    <Text kind="heading">{title}</Text>
    <Text tint={color.muted}>{text}</Text>
    {action}
  </View>
);

const s = StyleSheet.create({
  header: { backgroundColor: color.cobalt, paddingHorizontal: space.l, paddingBottom: space.l, gap: space.m },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 12, paddingRight: 16, borderRadius: 22, backgroundColor: color.butter },
  button: { minHeight: 50, paddingHorizontal: 22, borderRadius: 25, flexDirection: 'row', gap: space.s, alignItems: 'center', justifyContent: 'center' },
  cobalt: { backgroundColor: color.cobalt },
  butter: { backgroundColor: color.butter },
  plain: { backgroundColor: color.enamel, borderWidth: 2, borderColor: color.cobalt },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', borderWidth: 2 },
  chipOn: { backgroundColor: color.butter, borderColor: color.butter },
  chipLight: { backgroundColor: color.enamel, borderColor: color.line },
  chipDark: { backgroundColor: 'transparent', borderColor: '#6D86D3' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { backgroundColor: color.dish },
});
