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
| Video, up to 3 minutes | The phone reads a still every 3 seconds or so, then looks again wherever the text changed. Sound is not used |
| Recipe website | The phone opens the page and uses its recipe data (schema.org), or its text |
| TikTok link | The caption, from TikTok's public embed service |
| Instagram link | Instagram gives no reusable caption, so the app asks for a screenshot of it (or a paste) and keeps the link. Overlapping screenshots are joined |
| Pasted text | Sorted with the same rules |

On Android, people can also tap **Share** in TikTok, Instagram or Photos and pick Muss Kuba.

**What it can't do.** It reads words, so a photo of a dish with no text gives nothing. It understands English and French recipes. ML Kit doesn't read Arabic script. Handwriting is hit and miss. People check every recipe before it is saved, and the app points out ingredients that appear in the steps but not in the list.

| To change | Edit |
| --- | --- |
| How text is sorted into ingredients and steps | `packages/core/src/scan.ts`, with tests in `packages/core/test/scan.test.ts` |
| Names an ingredient goes by, in any language | `aliases` in `packages/core/src/ingredients.ts` |
| Recipe pages, captions and links | `packages/core/src/links.ts` |
| Text reading on phones, and in the web preview | `apps/mobile/src/data/text.ts` and `text.web.ts` |
| The Android share menu | `expo-sharing` in `apps/mobile/app.json`, and `apps/mobile/src/data/share.ts` |

A new version of ML Kit or a library with native code needs a new build. Expo Go can't run this app, because it doesn't include ML Kit.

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
