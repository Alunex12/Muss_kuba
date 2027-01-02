# Muss Kuba

A cooking guide that starts from what you have. Pick ingredients, see what you can cook, swap what's missing, and follow steps that adapt to the swap.

One codebase for iOS and Android (Expo SDK 58, React Native 0.88), a shared TypeScript engine, and an optional API on Fastify and Postgres.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run app        # then press i (iOS simulator), a (Android), or w (browser)
```

## Install on an Android phone

Build an APK in Expo's cloud. It needs a free Expo account and no Android Studio. From this folder:

```bash
npm install
git init && git add -A && git commit -m "Muss Kuba"    # EAS uploads what git tracks
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Open the link it prints on the phone, download the APK and allow the install.

## Run on a phone while developing

Make a development build with `npx expo run:ios` or `npx expo run:android` from `apps/mobile`.

The app needs no server. To add the backend:

```bash
npm run api        # in-memory store, for development

# or with Postgres
export DATABASE_URL=postgres://user:pass@localhost:5432/musskuba
npm run seed -w @musskuba/api
npm run start -w @musskuba/api
```

Then start the app with `EXPO_PUBLIC_API_URL=http://<your-computer's-IP>:8787 npm run app`. The app then refreshes its catalog at launch and backs up the kitchen, saved dishes and preferences.

```bash
npm test                                      # engine and API
TEST_DATABASE_URL=postgres://... npm test     # same API tests on Postgres too. Replaces the catalog in that database
npm run typecheck
```

## How it fits together

```
packages/core    ingredients, recipes, swap rules, and the engine. No dependencies
apps/mobile      the app. Runs the engine on the phone, saves to device storage
apps/api         serves the catalog, server-side suggestions, and per-device backup
```

**Suggestions run on the phone.** The catalog ships in the app, so results update on every tap and work offline. The API runs the same engine for catalogs too big to ship: Postgres narrows recipes with an ingredient index, then the engine ranks the shortlist.

**Swaps depend on the job.** Each recipe line says what an ingredient does (`bind`, `sauce`, `main`...). An egg that binds pancakes can become banana. An egg that is the omelette can't.

**Ranking.** Dishes with nothing missing come first. Then: share of ingredients covered (core ones count triple, swaps count by closeness), how much of your kitchen a dish uses, favorite cuisines and saved dishes. Diets and avoided ingredients are hard rules that also apply to the swaps.

**Steps are templates.** `{chicken.done}` prints the doneness cue of whatever is in the pan, and `[feta|...]` disappears when there is no feta. Markup is documented in `packages/core/src/types.ts`.

## Add content

Add to `ingredients.ts`, `recipes.ts` or `substitutions.ts` in `packages/core/src`, change `version` in `index.ts`, and run `npm test`. The tests catch unknown ids, unused ingredients, swaps that apply nowhere, and steps that read badly after a swap. New ingredients need a drawing in `apps/mobile/src/ui/art.tsx`. For a live database, run the seed again.

## Reading recipes from photos, videos and links

Everything is read on the phone. There is no AI service, no key, no server and nothing to pay for.

| What people add | How it is read |
| --- | --- |
| Screenshot, printed card, cookbook page | Google ML Kit reads the text. Its model ships in the app, so it works offline |
| Video, up to 3 minutes | The phone reads the exact frame every 2 seconds or so (`expo-video`), then looks again wherever the text changed. Sound is not used |
| Recipe website | The phone opens the page and uses its recipe data (schema.org), or its text without comments, ads and suggestions. Lines that may not belong to the recipe are shown for checking. The page's video is kept with the recipe |
| TikTok link | The caption, from TikTok's public embed service. If that isn't a whole recipe, also the words on the cover picture |
| Pinterest link | The pin's title and small cover picture, from Pinterest's public embed service. Rarely a whole recipe, so the app suggests the website behind the pin or a screenshot |
| Instagram link | Instagram gives no reusable caption, so the app asks for a screenshot of it (or a paste) and keeps the link. Overlapping screenshots are joined |
| Pasted text | Sorted with the same rules |

People can also tap **Share** in TikTok, Instagram or Photos and pick Muss Kuba.

**Several recipes at once.** "3 sauces", "pasta 3 ways" or a page with two dishes becomes a list of separate recipes to check and save together. The rules are in `scanRecipes` in `scan.ts`. A sauce, marinade or filling that belongs to one dish stays in it.

**Videos on recipe pages.** `packages/core/src/video.ts` finds the video a page shows with its recipe and keeps its address, title and length, never the video itself. Key moments come only from the site: its chapters, times in the description, or a timed transcript. YouTube, Vimeo and Dailymotion open in their own app at the moment you tap. A plain video file plays on the recipe screen (`apps/mobile/src/ui/Video.tsx`).

**Translating a recipe.** "Translate with Google" turns a recipe into English, French or Arabic on the phone, with Google ML Kit in a small Android module of our own, `apps/mobile/modules/recipe-translator`. Each language is downloaded once, about 30 MB, after asking. `packages/core/src/translate.ts` takes amounts, units and temperatures out before the translator sees a step and writes them back after. If one doesn't come back exactly once, the step stays in its own language. Only what is drawn changes: timers, swaps and allergy rules keep using the original. iPhones and the preview have no button. Before publishing the app in a store, follow Google's attribution page (https://docs.cloud.google.com/translate/attribution): it asks for its own badge and the full text of its disclaimer.

**Fixing misread text.** Pictures are enlarged and read at two sizes, and the better version of each line is kept. `packages/core/src/repair.ts` then puts back cooking words and amounts that readers mix up ("cucurnber", "2009 flour", "l tbsp"). Amounts it had to work out are shown in red for checking. Typed text is never changed.

**Release builds on Android.** Expo shrinks release code with R8, which breaks ML Kit: every photo fails with "getClass() on a null object reference", in the APK only. `expo-build-properties` in `app.json` turns that off and protects ML Kit's start-up classes. Keep both.

**Building on GitHub.** `.github/workflows/android-apk.yml` builds the same APK as `eas build -p android --profile preview`, on GitHub's computers. It uses none of Expo's monthly builds and signs with the same key. Add the repository secret `EXPO_TOKEN` once, then use Actions > Android APK > Run workflow. The APK is under Releases.

**Languages.** The app is written in English, and `apps/mobile/src/i18n` turns what is on the screen into French or Arabic. Fixed sentences are in `phrases.ts`, sentences with something in them in `patterns.ts`, and food names in `packages/core/src/foods.ts`. `npm test` fails when a sentence on a screen has no translation. Recipe steps, swap notes and the helper are still English. Arabic turns the whole app around, and on a phone it restarts once to do that.

**Weights and calories.** `packages/core/src/nutrition.ts` holds calories for 100 g (USDA FoodData Central, rounded) and turns cups of solid food into grams or whole pieces. The weights behind that are in `names.ts`.

**Hands-free cooking.** `packages/core/src/voice.ts` decides what is read and which words count. `apps/mobile/src/data/handsfree.ts` makes sure the app never listens while it speaks or an alarm rings. Voice commands need Android 13 and English installed for offline speech, because only then can Android promise that the sound stays on the phone. Other phones only read aloud.

**Timer on the lock screen.** `apps/mobile/modules/cooking-timer` is a small Android module of our own. It shows a silent notification whose countdown is drawn by Android, and Android removes it when the time is up. The alarm doesn't depend on it. iPhones and the preview don't have it. If a build fails on it, the log names `:cooking-timer`. Deleting that folder and `test/countdown.test.ts` removes the feature, and the rest of the app keeps working.

**Use it soon.** `packages/core/src/soon.ts` keeps an optional date for an ingredient. Dishes that use it come first among what can be cooked. A date that has passed never moves a dish up, because the app can't tell whether food is still good.

**Exchange with Shongir ushur.** Nothing is connected yet. `packages/core/src/exchange.ts` fixes two JSON formats for later:

- In: `{ "format": "musskuba-kitchen", "version": 1, "items": [{ "name": "Milk", "useBy": "2026-12-31" }] }`
- Out: `{ "format": "musskuba-shopping", "version": 1, "items": [{ "id": "egg", "name": "Eggs", "amounts": [{ "qty": 4, "unit": "pcs" }], "for": ["Shakshuka"] }] }`

Names the app doesn't know come back as `unknown` and are never guessed.

**Steak.** `packages/core/src/steak.ts` holds the times and temperatures for each way to cook it. Anything taken off below 63 °C (the US safe minimum) shows a warning, and the default stays above it.

**Turn and stir reminders.** A timed step can say when to stir or turn: `['Cook the onion.', 7, stir(2)]` in `recipes.ts`. For recipes people add, `cues.ts` reads it from clear words only. On the phone they use their own notification channel, "Turn and stir reminders".

**Mood game.** `packages/core/src/mood.ts` asks yes-or-no questions and guesses a dish. A new built-in dish needs a line in its `FEELS` table, and a test fails without it.

**APK and app bundle.** The `preview` build is an APK for 64-bit ARM phones only, set by `MUSSKUBA_PROCESSORS` in `eas.json` and `plugins/processors.js`. The `production` build is an app bundle for Google Play with every processor type.

**Real pages.** Sites wrap ingredients in remarks, prices and two sets of units: `500g/ 1 lb (4 cups) cherry tomatoes (, halved (Note 2)) ($1.20*)`. `cleanLine` in `lines.ts` takes those off. `packages/core/test/fixtures/real-lines.txt` holds lines from real sites; add any line that is read wrongly there first. A page that only names dishes ("20 lazy dinners") gives a list to pick from (`roundup` in `links.ts`), and each dish is then read from its own page.

**Foods alike.** `packages/core/src/kin.ts` groups foods that can stand in for each other. It gives a new ingredient its closest match, a swap in both directions, and an icon. Allergies and diets still rule out a swap.

**Typed items.** Anything can be typed into the shopping list, such as "2 onions, milk, paper towels" (`readToBuy`). What the app has no entry for keeps its own `name`.

**Shopping list.** `packages/core/src/shopping.ts` adds up what several dishes need and has no screen code, so another app can use it later. An item keeps what each dish asked for, so adding a dish twice doesn't double it. Tests are in `packages/core/test/shopping.test.ts`.

**First launch.** `apps/mobile/src/screens/Welcome.tsx` shows only when nothing was ever saved. The preview skips it.

**Layout on a phone.** A browser measures some layouts differently from a phone. `apps/mobile/test/firstuse.test.ts` checks the helper's bubbles with Yoga, the layout engine phones use.

**Allergies.** `packages/core/src/allergens.ts` is the one place that knows the allergen groups. Preferences, swaps, warnings and the helper all read it. An ingredient belongs to a group through its `traits`. Tests are in `packages/core/test/allergens.test.ts`.

**Changing what is saved on the phone.** Raise `VERSION` in `apps/mobile/src/data/migrate.ts` and add a step to `migrate`. Without that, people lose their kitchen and recipes when they update.

**Timers.** A timer is saved as its end time in `apps/mobile/src/data/session.ts`, so it stays right after the phone sleeps. `src/data/alarm.ts` schedules the notification and plays the sound, and `src/ui/Bell.tsx` rings on every screen. The browser preview uses `alarm.web.ts`, which can't notify.

**A new version.** Raise `version` in `apps/mobile/app.json` and in the three `package.json` files of `apps` and `packages`. A test checks that the app's two match. EAS raises the build number by itself. The version is shown at the end of Preferences.

**Stopping the timer sound.** Pause the player. `remove()` in expo-audio leaves it playing on Android. `src/data/ringer.ts` takes care of it, with a test.

**Amounts.** `formatAmount` in `packages/core/src/engine.ts` rounds scaled amounts to ones a kitchen can measure. Baking, and any recipe at its own size, is shown exactly. Fractions are always written like 1/2, because the font has no thirds.

**Reading order.** `packages/core/src/page.ts` turns the loose boxes of the text reader into lines, blocks and panels, and reads them the way a person would: posters with panels, lists side by side, columns, tables, tips. Four posters that once failed are kept as tests in `packages/core/test/page.test.ts`, so they can't break again. To add one, save its boxes there.

**Small fractions.** ½ and ¼ often come out as a letter ("M cup"). They are put back as ½ and shown for checking, with one tap for ¼, ⅓, ½, ¾ or 1.

**Pictures laid out as a grid.** `packages/core/src/layout.ts` puts each food's name and amount together when they stand under a photo, finds the dish's name beside or above the row, and makes one recipe per row. Two readings are combined by position, so a label missed once is still found.

**One or several.** Before reading, choose “Work it out”, “One” or “Several”. A single result can still be split with “This is more than one recipe”, and a split one can be joined again.

**Sections.** A line that ends in a colon, such as `Sauce:`, starts a section in the ingredients or the steps. An ingredient in two sections is still bought and swapped once; each section shows its own share (`parts` on a recipe). Plain water is kept beside the ingredients (`water` on a recipe), because it never has to be bought.

**Protein, carbs and fat.** `macros` in `packages/core/src/nutrition.ts`, per 100 g, next to the calories. A test compares the two, so a typing mistake shows up.

**From the steps.** Foods the steps name are added to the ingredients, with the amount when the step gives one (`fillFromSteps` in `import.ts`). A line that is deleted stays deleted.

**Prep words.** "1 chopped onion" adds "Chop the onion." to the steps, unless they already say it (`packages/core/src/prep.ts`).

**What it can't do.** It reads words, so a photo of a dish with no text gives nothing. It understands English and French recipes. ML Kit doesn't read Arabic script. Handwriting is hit and miss. People check every recipe before it is saved, and the app points out ingredients that appear in the steps but not in the list.

| To change | Edit |
| --- | --- |
| How text is sorted into ingredients and steps | `packages/core/src/scan.ts`, with tests in `packages/core/test/scan.test.ts` |
| Misread words and amounts | `packages/core/src/repair.ts`, with tests in `packages/core/test/repair.test.ts` |
| Names an ingredient goes by, in any language | `aliases` in `packages/core/src/ingredients.ts` |
| Which names are the same ingredient, and how amounts add up | `packages/core/src/names.ts`, with tests in `packages/core/test/import.test.ts` |
| Recipe pages, captions and links | `packages/core/src/links.ts` |
| What a line is: a kitchen tool, water, praise, a section, or two ingredients in one | `packages/core/src/lines.ts`, with tests in `packages/core/test/lines.test.ts` |
| Text reading on phones, and in the web preview | `apps/mobile/src/data/text.ts` and `text.web.ts` |
| The Android share menu | `expo-sharing` in `apps/mobile/app.json`, and `apps/mobile/src/data/share.ts` |

A new version of ML Kit or a library with native code needs a new build. Expo Go can't run this app, because it doesn't include ML Kit.

**Duplicates.** "1 chopped onion", "1 whole onion" and "1 oignon émincé" become 3 onions. Grams, pieces and spoons are added with average weights and marked "about". An amount that can't be added is shown, never dropped.

## iPhone version

The same code runs on iPhone and iPad with iOS 16.4 or later: same screens, same on-device text reader (Google ML Kit), same Share menu entry. Builds run on Expo's Macs, so Windows is enough.

| To get it on | Run in `apps/mobile` | Needs |
| --- | --- | --- |
| Registered iPhones, by link | `npx eas-cli@latest device:create`, then `npx eas-cli@latest build --platform ios --profile preview` | Apple Developer Program |
| Testers through TestFlight | `npx eas-cli@latest build --platform ios --profile production --auto-submit` | Apple Developer Program |
| The simulator on a Mac | `npx eas-cli@latest build --platform ios --profile simulator` | A Mac with Xcode, no Apple account |

The simulator build reads text with Apple's Vision instead, because ML Kit doesn't run on simulators of newer Macs. `plugins/share-name.js` puts the app's name in the share menu.

## Kitchen helper

The chat works offline, with no account, server or model to download. It is a set of rules in `packages/core/src/assistant.ts` over the recipes, swaps and ingredients on the phone, with tests in `packages/core/test/assistant.test.ts`. It suggests dishes, finds swaps, scales amounts, converts units, reads out steps, gives safe cooking temperatures and explains the app. It is not a language model: outside those subjects it says it doesn't know. To teach it an app answer, add a line to `HELP`.

While a dish is being cooked it also does this, typed in the chat or, with voice commands on, said in English:

- **Timers** (`timers.ts`): "set a timer for 10 minutes", "how long is left?", "5 more minutes", "stop the timer". They belong to the dish being cooked, next to the steps' own timers, and ring and show on the lock screen like those. A timer starts at once. When several run and it isn't clear which one is meant, it asks.
- **Something has run out**: "I have no cream" lists the swaps allowed for this dish, each with a button that puts it in the dish. Diets and allergies apply as everywhere.
- **While you wait** (`meanwhile.ts`): what the next steps need that isn't in the pan yet. The cooking screen shows it too while a step's timer runs. It only names foods of the recipe.

Questions can be in English, simple French or simple Arabic. `arabic.ts` only accepts whole sentences it understands completely, so "without eggs" can't get lost. Answers come in the app's language: `apps/mobile/src/i18n/helper.ts` turns them over, with the advice about swaps in `notes.ts`. `apps/mobile/test/helper.test.ts` asks it hundreds of questions and fails when something stays in English. A recipe's own steps stay as written, or in the translation made on the phone.

## Your own ingredients

Kitchen, then **Add your own ingredient**. The icon can be one of the app's drawings, a jar color, an emoji or a photo, which is cut to 144 x 144 and saved with the ingredient.

## Themes

Preferences has **Same as phone**, **Light** and **Dark**. Colors are in `apps/mobile/src/ui/theme.ts`, named by what they are for. Screens get them from `useColor()` and `makeStyles()`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/catalog` | Everything, with an ETag |
| POST | `/v1/suggestions` | Ranked dishes for a kitchen and preferences |
| POST | `/v1/recipes/:id/resolve` | One dish with swaps, amounts and steps |
| POST | `/v1/devices` | Creates an anonymous device token |
| GET, PUT | `/v1/state` | Backup. The newest write wins |

## Before you ship

- **Recipes:** the recipes and swaps are starter content that nobody has test-cooked. Have a cook review them, including the food safety temperatures.
- **Allergens:** diet filters work by ingredient type. They don't know brands or traces.
- **Accounts:** tokens are per device, so there is no sharing between phones or recovery after reinstalling. Add sign-in for that, and move the token to `expo-secure-store`.
- **Timers:** they keep correct time in the background but only alert while the app is open. Use `expo-notifications` for lock-screen alerts.
- **API:** restrict CORS to your own origins. The rate limit is in memory, so use Redis if you run several servers.
- **Privacy:** photos and videos stay on the phone. Links contact the site they point to, and the optional server stores the kitchen and preferences. Say so in a privacy policy, which Google Play requires.
- **iPhone sharing:** the share menu is set up for Android only.
