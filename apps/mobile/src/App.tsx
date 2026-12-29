import { useEffect, useState, type ReactNode } from 'react';
import { Appearance, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { Tajawal_400Regular } from '@expo-google-fonts/tajawal/400Regular';
import { Tajawal_500Medium } from '@expo-google-fonts/tajawal/500Medium';
import { Tajawal_700Bold } from '@expo-google-fonts/tajawal/700Bold';
import { Tajawal_800ExtraBold } from '@expo-google-fonts/tajawal/800ExtraBold';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNavigationContainerRef, DarkTheme, DefaultTheme, NavigationContainer, type InitialState } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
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
import { Chat } from './screens/Chat';
import { Ingredient } from './screens/Ingredient';
import { Saved } from './screens/Saved';
import { Shopping } from './screens/Shopping';
import { Soon } from './screens/Soon';
import { Welcome } from './screens/Welcome';
import { Bell } from './ui/Bell';
import { Safe, safe, SaveProblem } from './ui/Safe';
import { GroupQuestion } from './ui/GroupQuestion';
import { Glyph, type GlyphName } from './ui/art';
import { useColor, useScheme } from './ui/scheme';
import { framed, useFontScale } from './ui/system';
import { arabic, font } from './ui/theme';
import { phoneLanguage, setDirection } from './i18n/direction';
import { languageOf, rtl, speak, tr } from './i18n/tr';

const navigation = createNavigationContainerRef<Stack>();
/** Where someone was, so changing the language doesn't send them back to the start. */
let place: InitialState | undefined;

/** Opens "Add a recipe" when something is shared to the app from TikTok, Instagram or the photo library. */
function Shared() {
  useShared((incoming) => {
    useApp.setState({ incoming });
    if (navigation.isReady() && navigation.getCurrentRoute()?.name !== 'Add') navigation.navigate('Add');
  });
  return null;
}

// Made once, so React Navigation always sees the same screens.
const [KitchenTab, RecipesTab, SavedTab, PreferencesTab] = [safe(Kitchen), safe(Recipes), safe(Saved), safe(Preferences)];
const [RecipePage, AddPage, IngredientPage, ChatPage, CookPage, ShoppingPage, SoonPage] = [safe(RecipeScreen), safe(AddRecipe), safe(Ingredient), safe(Chat), safe(Cook), safe(Shopping), safe(Soon)];

const StackNav = createNativeStackNavigator<Stack>();
const TabNav = createBottomTabNavigator<Tabs>();
const icons: Record<keyof Tabs, GlyphName> = { Kitchen: 'kitchen', Recipes: 'dishes', Saved: 'heart', Preferences: 'prefs' };

const Home = () => {
  const { bottom } = useSafeAreaInsets();
  const color = useColor();
  const { width } = useWindowDimensions();
  // "Preferences" is the longest name. Labels grow with the phone's text size until it fills a quarter of the screen, and icons grow with them.
  const scale = Math.min(useFontScale(), 2);
  const label = Math.min(13 * scale, (Math.min(width, 640) / 4 - 8) / 6.3);
  const icon = Math.round(24 * Math.min(scale, 1.35));
  return (
  <TabNav.Navigator screenOptions={({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: color.accent,
    tabBarInactiveTintColor: color.muted,
    tabBarLabel: tr(route.name),
    tabBarLabelStyle: { fontFamily: rtl() ? arabic[font.medium] : font.medium, fontSize: label, lineHeight: Math.round(label * 1.5) },
    tabBarAllowFontScaling: false,
    tabBarLabelPosition: 'below-icon',
    tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.line, elevation: 0, height: 28 + icon + Math.round(label * 1.5) + bottom, paddingTop: 6, paddingBottom: bottom + 8 },
    tabBarIconStyle: { width: icon, height: icon },
    tabBarIcon: ({ color: tint, focused }) => <Glyph name={icons[route.name]} size={icon} tint={tint} filled={focused && route.name === 'Saved'} />,
  })}>
    <TabNav.Screen name="Kitchen" component={KitchenTab} />
    <TabNav.Screen name="Recipes" component={RecipesTab} />
    <TabNav.Screen name="Saved" component={SavedTab} />
    <TabNav.Screen name="Preferences" component={PreferencesTab} />
  </TabNav.Navigator>
  );
};

/** On a wide browser window the app keeps its phone shape. Phones and tablets fill the screen. */
function Frame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  // On a phone the whole app is turned around for Arabic (direction.ts). A browser is told here.
  const dir = Platform.OS === 'web' ? { dir: rtl() ? 'rtl' : 'ltr' } as object : undefined;
  if (Platform.OS !== 'web' || width < 560 || !framed()) return <View {...dir} style={{ flex: 1 }}>{children}</View>;
  return <View {...dir} style={s.table}><View style={[s.phone, { height: Math.min(height - 32, 880) }]}>{children}</View></View>;
}

/** Tells the system which theme the app is in, so the keyboard, menus and navigation buttons match. */
function useNativeTheme() {
  const choice = useApp((x) => x.theme);
  const { surface } = useColor();
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
  }, [choice]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(surface).catch(() => {}); }, [surface]);
}

/** The last safety net: whatever breaks, the app can start again with everything that was saved. */
export default function App() {
  return <SafeAreaProvider><Safe><Main /></Safe></SafeAreaProvider>;
}

function Main() {
  const color = useColor();
  const scheme = useScheme();
  useNativeTheme();
  const [fonts, fontError] = useFonts({ Gabarito_400Regular, Gabarito_500Medium, Gabarito_700Bold, Gabarito_800ExtraBold, Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold, Tajawal_800ExtraBold });
  const choice = useApp((x) => x.language);
  const lang = languageOf(choice, phoneLanguage());
  const [turned, setTurned] = useState<string>();
  const ready = useApp((x) => x.ready);
  const welcome = useApp((x) => x.welcome);
  const [route, setRoute] = useState<string>();
  useEffect(() => (ready ? startSync() : undefined), [ready]);
  useEffect(() => (ready ? startCloud() : undefined), [ready]);
  useEffect(() => { if (ready) setDirection(lang).then((again) => { if (!again) setTurned(lang); }); }, [ready, lang]);
  if ((!fonts && !fontError) || !ready || turned !== lang) return <View style={{ flex: 1, backgroundColor: color.header }} />;
  speak(lang);
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: color.surface, card: color.surface, border: color.line, primary: color.accent, text: color.ink } };

  return (
    <>
      <StatusBar style="light" />
      {/* Another language starts the screens afresh, so nothing is left in the old one. */}
      <Frame key={lang}>
        {/* In place of the app, not over it: a screen reader would otherwise find the screens underneath. */}
        {welcome ? <Welcome /> : <NavigationContainer ref={navigation} direction={rtl() ? 'rtl' : 'ltr'} {...(place ? { initialState: place } : {})} onStateChange={(now) => { place = now as InitialState | undefined; setRoute(navigation.getCurrentRoute()?.name); }} theme={theme} documentTitle={{ enabled: false }}>
          <StackNav.Navigator screenOptions={{ headerShown: false }}>
            <StackNav.Screen name="Home" component={Home} />
            <StackNav.Screen name="Recipe" component={RecipePage} />
            <StackNav.Screen name="Add" component={AddPage} />
            <StackNav.Screen name="Ingredient" component={IngredientPage} />
            <StackNav.Screen name="Chat" component={ChatPage} />
            <StackNav.Screen name="Shopping" component={ShoppingPage} />
            <StackNav.Screen name="Soon" component={SoonPage} />
            <StackNav.Screen name="Cook" component={CookPage} options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          </StackNav.Navigator>
          <Shared />
        </NavigationContainer>}
        <Bell cooking={route === 'Cook'} open={() => { if (navigation.isReady() && navigation.getCurrentRoute()?.name !== 'Cook') navigation.navigate('Cook'); }} />
        <SaveProblem />
        <GroupQuestion />
      </Frame>
    </>
  );
}

const s = StyleSheet.create({
  table: { flex: 1, backgroundColor: '#26346B', alignItems: 'center', justifyContent: 'center' },
  phone: { width: 412, borderRadius: 40, overflow: 'hidden', borderWidth: 6, borderColor: '#0A0F22' },
});
