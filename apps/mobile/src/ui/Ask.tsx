import { useEffect, type ReactNode } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Text } from './kit';
import { makeStyles } from './scheme';
import { space } from './theme';

/** A question over the screen with two answers. Back means the second, safer one. */
export function Ask({ title, children, yes, no, onYes, onNo }: { title: string; children: ReactNode; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const s = useStyles();
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onNo(); return true; });
    return () => sub.remove();
  }, [onNo]);
  return (
    <View style={[StyleSheet.absoluteFill, s.shade]} accessibilityViewIsModal>
      <View accessibilityRole="alert" style={[s.sheet, { paddingBottom: Math.max(bottom, space.l) }]}>
        <Text kind="heading">{title}</Text>
        <Text>{children}</Text>
        <View style={{ gap: space.s, paddingTop: space.s }}>
          <Button label={no} onPress={onNo} />
          <Button tone="plain" label={yes} onPress={onYes} />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((color) => ({
  shade: { backgroundColor: 'rgba(16,28,68,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.l, gap: space.s },
}));
