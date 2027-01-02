import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, dayText, daysUntil, monthGrid, monthText } from '@musskuba/core';
import { useApp, useToday } from '../data/store';
import { rtl, tr } from '../i18n/tr';
import { Button, Chip, IconButton, Text } from './kit';
import { makeStyles, useColor } from './scheme';
import { font, space } from './theme';

const choices: [string, number][] = [['Today', 0], ['Tomorrow', 1], ['3 days', 3], ['1 week', 7]];
const LETTERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A month to tap a day in. The week starts on Saturday in Arabic, and on Monday otherwise. */
function Calendar({ value, today, onPick }: { value: string; today: string; onPick: (day: string) => void }) {
  const color = useColor();
  const s = useStyles();
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const first = rtl() ? 5 : 0;
  const weeks = monthGrid(month, first);
  const move = (n: number) => { const [y, m] = month.split('-').map(Number) as [number, number]; const at = y * 12 + m - 1 + n; setMonth(`${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}`); };
  return (
    <View style={s.calendar}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="back" label="Previous month" disabled={month <= today.slice(0, 7)} onPress={() => move(-1)} />
        <Text kind="strong" accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center' }}>{monthText(month)}</Text>
        <IconButton icon="next" label="Next month" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {LETTERS.map((_, i) => <Text key={i} kind="small" tint={color.muted} maxFontSizeMultiplier={1.2} style={s.letter}>{LETTERS[(i + first) % 7]!}</Text>)}
      </View>
      {weeks.map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((day, k) => {
            if (!day) return <View key={k} style={s.cell} />;
            const on = day === value;
            const past = day < today;
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={tr(dayText(day))} accessibilityState={{ selected: on, disabled: past }} disabled={past} onPress={() => onPick(day)} style={({ pressed }) => [s.cell, pressed && { opacity: 0.7 }]}>
                <View style={[s.day, day === today && { borderColor: color.accent }, on && { backgroundColor: color.button, borderColor: color.button }]}>
                  <Text maxFontSizeMultiplier={1.2} tint={on ? color.onButton : past ? color.outline : color.ink} style={{ fontFamily: on ? font.bold : font.medium }}>{String(Number(day.slice(8)))}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** When to use something: a quick choice, a day in the calendar, or a day more or less. */
export function SoonPicker({ id }: { id: string }) {
  const s = useStyles();
  const { soon, setSoon } = useApp();
  const today = useToday();
  const by = soon[id];
  const left = by ? daysUntil(by, today) : null;
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: space.m }}>
      <View style={s.wrap}>
        <Chip label="Not marked" on={by === undefined} onPress={() => setSoon(id, null)} />
        <Chip label="Soon, no date" on={by === ''} onPress={() => setSoon(id, '')} />
        {choices.map(([label, n]) => <Chip key={n} label={label} on={left === n} onPress={() => setSoon(id, addDays(today, n))} />)}
      </View>
      <Button tone="plain" label={open ? 'Hide the calendar' : 'Pick a date'} icon="calendar" onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start' }} />
      {open && <Calendar key={by ?? ''} value={by ?? ''} today={today} onPick={(day) => setSoon(id, day)} />}
      {by ? (
        <View style={[s.wrap, { alignItems: 'center' }]}>
          <IconButton icon="minus" label="One day earlier" onPress={() => setSoon(id, addDays(by, -1))} />
          <Text kind="strong" accessibilityLiveRegion="polite" style={{ minWidth: 120, textAlign: 'center' }}>{dayText(by)}</Text>
          <IconButton icon="plus" label="One day later" onPress={() => setSoon(id, addDays(by, 1))} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  calendar: { borderRadius: 20, padding: space.s, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, maxWidth: 420, width: '100%' },
  letter: { flex: 1, textAlign: 'center', fontSize: 13 },
  cell: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
  day: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
}));
