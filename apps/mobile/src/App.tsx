import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNavigationContainerRef, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from './data/store';
import { useShared } from './data/share';
import { startSync } from './data/sync';
import { startCloud } from './data/cloud';
import type { Stack, Tabs } from './nav';
import { AddRecipe } from './screens/AddRecipe';
import { Cook } from './screens/Cook';
import { Kitchen } from './screens/Kitchen';
import { Preferences } from './screens/Preferences';
import { RecipeScreen } from './screens/Recipe';
import { Recipes } from './screens/Recipes';
import { Saved } from './screens/Saved';
import { Glyph, type GlyphName } from './ui/art';
import { color, font } from './ui/theme';

const navigation = createNavigationContainerRef<Stack>();

/** Opens "Add a recipe" when something is shared to the app from TikTok, Instagram or the photo library. */
function Shared() {
  useShared((incoming) => {
    useApp.setState({ incoming });
    if (navigation.isReady() && navigation.getCurrentRoute()?.name !== 'Add') navigation.navigate('Add');
  });
  return null;
}

const StackNav = createNativeStackNavigator<Stack>();
const TabNav = createBottomTabNavigator<Tabs>();
const icons: Record<keyof Tabs, GlyphName> = { Kitchen: 'kitchen', Recipes: 'dishes', Saved: 'heart', Preferences: 'prefs' };
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: color.enamel, primary: color.cobalt, text: color.ink } };

const Home = () => {
  const { bottom } = useSafeAreaInsets();
  return (
  <TabNav.Navigator screenOptions={({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: color.cobalt,
    tabBarInactiveTintColor: color.muted,
    tabBarLabelStyle: { fontFamily: font.medium, fontSize: 13, lineHeight: 20 },
    tabBarLabelPosition: 'below-icon',
    tabBarStyle: { borderTopColor: color.line, elevation: 0, height: 72 + bottom, paddingTop: 6, paddingBottom: bottom + 8 },
    tabBarIcon: ({ color: tint, focused }) => <Glyph name={icons[route.name]} tint={tint} filled={focused && route.name === 'Saved'} />,
  })}>
    <TabNav.Screen name="Kitchen" component={Kitchen} />
    <TabNav.Screen name="Recipes" component={Recipes} />
    <TabNav.Screen name="Saved" component={Saved} />
    <TabNav.Screen name="Preferences" component={Preferences} />
  </TabNav.Navigator>
  );
};

/** On a wide browser window the app keeps its phone shape. Phones and tablets fill the screen. */
function Frame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 560) return <View style={{ flex: 1 }}>{children}</View>;
  return <View style={s.table}><View style={[s.phone, { height: Math.min(height - 32, 880) }]}>{children}</View></View>;
}

export default function App() {
  const [fonts, fontError] = useFonts({ Gabarito_400Regular, Gabarito_500Medium, Gabarito_700Bold, Gabarito_800ExtraBold });
  const ready = useApp((x) => x.ready);
  useEffect(() => (ready ? startSync() : undefined), [ready]);
  useEffect(() => (ready ? startCloud() : undefined), [ready]);
  if ((!fonts && !fontError) || !ready) return <View style={{ flex: 1, backgroundColor: color.cobalt }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Frame>
        <NavigationContainer ref={navigation} theme={theme} documentTitle={{ enabled: false }}>
          <StackNav.Navigator screenOptions={{ headerShown: false }}>
            <StackNav.Screen name="Home" component={Home} />
            <StackNav.Screen name="Recipe" component={RecipeScreen} />
            <StackNav.Screen name="Add" component={AddRecipe} />
            <StackNav.Screen name="Cook" component={Cook} options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          </StackNav.Navigator>
          <Shared />
        </NavigationContainer>
      </Frame>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  table: { flex: 1, backgroundColor: color.butter, alignItems: 'center', justifyContent: 'center' },
  phone: { width: 412, borderRadius: 40, overflow: 'hidden', backgroundColor: color.enamel, borderWidth: 6, borderColor: color.ink },
});
