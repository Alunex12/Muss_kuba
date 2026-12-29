import { cookedAs, doneness, steakWarning } from '@musskuba/core';
import { View } from 'react-native';
import { useApp } from '../data/store';
import { Chip, Text } from './kit';
import { useColor } from './scheme';
import { space } from './theme';

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);

/** How someone likes a steak. The same choice in Preferences and on steak dishes. */
export function SteakChoice() {
  const color = useColor();
  const steak = useApp((x) => x.prefs.steak);
  const setPrefs = useApp((x) => x.setPrefs);
  const d = cookedAs(steak);
  return (
    <View style={{ gap: space.s, width: '100%' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {doneness.map((x) => <Chip key={x.id} label={cap(x.name)} on={x.id === d.id} onPress={() => setPrefs({ steak: x.id })} />)}
      </View>
      <Text kind="small" tint={color.muted}>{d.side} minutes a side, off the heat at {d.off} °C: {d.look}.</Text>
      {steakWarning(d) !== '' && <Text kind="small">{steakWarning(d)}</Text>}
    </View>
  );
}
