# Cleaner imports, videos, translation and a more useful helper

Status: direction approved 2027-01-01 (on the phone, four stages, no open-ended AI chat).

## Why

People find recipes online in one language and cook in another. Muss Kuba should take a recipe in cleanly from any website, show it in the reader's language, make use of its video, and help more while cooking. (The "why" is our reading of the request.)

## Goals

Four stages, in this order. Each is usable on its own and gets its own plan.

1. **Clean pages.** Comments, ads, newsletters and "you may also like" are removed before a page is read. Recipe microdata is understood as well as JSON-LD. Doubtful lines are flagged for checking, not silently saved.
2. **Videos.** A recipe keeps its page's video: title, length, play button. Chapters or a transcript supplied by the site become a short list of key moments to tap. Without them there is no summary.
3. **Translation.** A "Translate" button turns a recipe into English, French or Arabic. The original stays one tap away.
4. **Kitchen helper.** Say or type "set a timer for 10 minutes", "how long is left?", "I have no cream". It suggests what to prepare while something simmers. Its answers come in the app's language.

## Non-goals

- Cloud AI, API keys, a required server, or open-ended chat.
- Downloading videos from other services, or summarizing a video from its sound or pictures.
- Languages beyond English, French and Arabic.

## Anti-goals

- Inventing content: a summary, step or amount that the source didn't give.
- Losing a real ingredient or step while cleaning. When unsure, keep the line and flag it.
- Changing an amount, unit or temperature in translation.
- Weakening allergy rules. They apply to every swap, in every language.

## Constraints

- Rules live in `packages/core`, which has no dependencies and no DOM. Phone-only work lives in `apps/mobile/src/data`.
- Every sentence on a screen needs French and Arabic (`npm test` checks this).
- Changes to saved data need a step in `apps/mobile/src/data/migrate.ts`.
- The web preview can't visit other sites, so links are checked on a phone.

## Approaches

- **On the phone (chosen).** Free, private, and works offline once a page is read and a language is downloaded. Plainer translations; the helper answers from rules.
- **On the phone with an optional AI helper.** Freer conversation, but needs a server and a paid key. Can be added later.
- **Cloud AI for everything.** Best wording, but costs per use, needs a connection, and sends recipes off the phone.

## Design calls (ours, open to correction)

- **Stage 1:** structured recipe data wins over page text. Only when there is none is the page cleaned and read as text.
- **Stage 2:** the video is an optional field on the recipe, holding an address and the site's metadata, never the file.
- **Stage 3:** Google ML Kit's on-device translator, through a small native module of our own like `cooking-timer`. Languages download once, after the person agrees. Amounts, units, temperatures and known food names are handled by the app, outside the translator. Translations are stored beside the original.
- **Stage 4:** timer requests become a new kind of helper action that uses the existing timers.

## Left to the builder

Module boundaries within the rules above, exact wording, and the filter's word lists, as long as tests cover both what is removed and what must be kept.
