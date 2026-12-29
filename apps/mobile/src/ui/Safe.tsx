import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onSaveChange } from '../data/saving';
import { useApp } from '../data/store';
import { Glyph } from './art';
import { Button, Text } from './kit';
import { useColor } from './scheme';
import { space } from './theme';

function Broken({ retry, back }: { retry: () => void; back?: (() => void) | undefined }) {
  const color = useColor();
  return (
    <View accessibilityLiveRegion="assertive" style={{ flex: 1, backgroundColor: color.surface, justifyContent: 'center', alignItems: 'flex-start', gap: space.m, padding: space.xl }}>
      <Text kind="heading">Something went wrong here</Text>
      <Text>Your kitchen, recipes and preferences are still saved on this phone.</Text>
      <Button label="Try again" onPress={retry} />
      {back && <Button tone="plain" label="Go back" onPress={back} />}
    </View>
  );
}

/** Catches a crash while drawing, so the rest of the app and everything saved stay as they were. */
export class Safe extends Component<{ children: ReactNode; back?: (() => void) | undefined }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() { return this.state.broken ? <Broken back={this.props.back} retry={() => this.setState({ broken: false })} /> : this.props.children; }
}

/** A screen with its own safety net. Call it once per screen, outside of drawing. */
export const safe = <P extends object>(Screen: ComponentType<P>): ComponentType<P> => function SafeScreen(props: P) {
  const { navigation: nav } = props as { navigation?: { canGoBack(): boolean; goBack(): void } };
  return <Safe back={nav?.canGoBack() ? () => nav.goBack() : undefined}><Screen {...props} /></Safe>;
};

/** Shown while changes can't be written to the phone. */
export function SaveProblem() {
  const color = useColor();
  const { bottom } = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => onSaveChange((f) => { setFailed(f); if (!f) setHidden(false); }), []);
  if (!failed || hidden) return null;
  return (
    <View accessibilityLiveRegion="assertive" style={{ position: 'absolute', left: space.m, right: space.m, bottom: bottom + 84, gap: space.s, padding: space.m, borderRadius: 16, borderWidth: 2, borderColor: color.tomato, backgroundColor: color.surface }}>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <Glyph name="close" size={22} tint={color.tomato} />
        <Text style={{ flex: 1 }}>Your latest changes aren’t saved. Your phone may be out of space. Free some up, then try again before you close the app.</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: space.s }}>
        {/* Any change to the store writes everything again. */}
        <Button label="Try again" onPress={() => useApp.setState({})} />
        <Button tone="plain" label="Hide" onPress={() => setHidden(true)} />
      </View>
    </View>
  );
}
