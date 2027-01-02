# Translation Implementation Plan

> Carried out task by task in one session, tests first. Nothing is committed unless asked.

**Goal:** a "Translate with Google" button shows any recipe in English, French or Arabic, translated on the phone. The original stays one tap away.

**Architecture:** the rules (which language, what is protected, what is trusted) are in `packages/core/src/translate.ts` and take any `say` function. A small Android module, `modules/recipe-translator`, wraps ML Kit. `ui/Translate.tsx` joins them for the recipe and cooking screens.

**Tech Stack:** TypeScript, Expo modules (Kotlin), `com.google.mlkit:translate:17.0.3`. No new npm package.

**Spec:** `docs/superpowers/specs/2027-01-01-recipe-intelligence-design.md`, stage 3.

## Global Constraints

- Never change an amount, unit or temperature. No unit is converted.
- A language is downloaded only after the person agrees (about 30 MB each).
- Allergy rules, swaps, timers and calories keep using the original recipe. Only what is drawn changes.
- Every sentence on a screen is in French and Arabic too.
- Google asks for "Translate with Google" on the button, a credit beside the result and a notice in the app.

## Decisions

- **The finished text is translated, not the template.** Swaps and servings are already filled in, so there is no markup for the translator to break. Another swap gives a new sentence, which is translated on the spot, offline.
- **Stored by sentence:** `translations[recipeId] = { to, on, texts: { fr: { original: translated } } }`. An edited step has no entry, so an old translation can't stick to it.
- **Stand-in numbers:** "2 tbsp" becomes a number such as 731, and each has to come back exactly once. Otherwise a sentence without measures is tried as it is and its numbers are compared. Otherwise the step stays in its own language, and the screen says so.
- **Foods:** lists use the app's own names. Inside a sentence the translator writes them, because a stand-in there would break the grammar. A known food it left untranslated is replaced by the app's name.
- **The language of a recipe** is found from common words. When it is unclear, no button is shown.
- **Reading aloud** has an English voice, so it reads a translation only when that is English.

## Review Focus

1. The translator drops, doubles or changes a number: the step stays as it was.
2. No connection, or a download that never ends: a message and "Try again", never an endless wait.
3. Two screens that want different sentences of one recipe don't undo each other's work.
4. Damaged saved translations, or a deleted or edited recipe: the app opens and shows the original.
5. iPhone, web preview, or an old build without the module: no button, nothing breaks.

## Tasks

- [x] **Task 1:** `packages/core/src/translate.ts` and `test/translate.test.ts`: `type Lang`, `languageOfText(text): Lang | null`, `translateText(text, from, to, say): Promise<string>` (the original when it can't be trusted).
- [x] **Task 2:** `modules/recipe-translator` (`downloaded()`, `download(from, to)`, `translate(text, from, to)`), `src/data/translators.ts` (`createTranslators(native)`) and `src/data/translate.ts`, with `test/translate.test.ts`.
- [x] **Task 3:** `SavedState.translations`, version 7, store actions, removal with the recipe.
- [x] **Task 4:** `ui/Translate.tsx` on the recipe and cooking screens, phrases, README.
- [x] **Task 5:** preview in English and Arabic with a stand-in translator, self-review against Review Focus, all tests.

## Found while checking (2027-01-02)

- A name that says more than the recipe ("oil" as olive oil) is no longer put in for an untranslated word.
- "2 C flour" was read as a temperature. It is two cups now.
- Checked with a stand-in translator in the preview. Not checked: the Kotlin module (no Android tools on this computer), a real download, and how well Google's translations read.
- Before a store release: Google's badge and the full text of its disclaimer (see README).
