# Kitchen Helper Implementation Plan

> Carried out task by task in one session, tests first. Nothing is committed unless asked.

**Goal:** while cooking, say or type "set a timer for 10 minutes", "how long is left?" or "I have no cream". The app also says what to have ready while something simmers. Answers come in the app's language.

**Architecture:** the rules are in `packages/core` and change nothing themselves. A reply can carry `timer` (what was asked for) and `swaps` (buttons). `data/session.ts` applies them to the dish being cooked. `i18n/helper.ts` turns the finished English answer into French or Arabic.

**Tech Stack:** TypeScript. No new package, no AI, no connection.

**Spec:** `docs/superpowers/specs/2027-01-01-recipe-intelligence-design.md`, stage 4.

## Global Constraints

- Nothing is invented: suggestions only name foods and steps of the recipe being cooked.
- Diet and allergy rules apply to every swap, in every language. An allergy the helper can't read is never ignored silently.
- Amounts come from the existing rules for swaps.
- The kitchen and the dish change only through a button. A timer starts at once, because that is exactly what was asked.

## Decisions

- **Timers stay part of the dish being cooked.** They ring, show on the lock screen and survive a restart as they do today. With nothing cooking, the helper says so.
- **A timer of one's own** (`own: true`) stands beside the step's timer and never replaces it. Asking for exactly the step's own time starts the step's timer.
- **Several timers:** "stop" and "5 more minutes" mean the one that rings, or the only one. Otherwise the helper asks which.
- **"I have no cream"** lists the swaps allowed for this dish, each with a button. A swap already in use can be swapped again.
- **Meanwhile:** the foods the nearest later step needs that aren't in the pan yet, or a step that itself starts with "Meanwhile". Nothing is suggested while a step has to be stirred all the time.
- **Arabic questions** are matched as whole sentences and turned into the English ones the helper knows. Anything else gets "I didn't get that", so "without eggs" can't get lost.
- **Voice:** the existing English voice commands also take timer requests and "I have no …". Ordinary talk still does nothing.

## Review Focus

1. Asking for a timer while the step's timer runs: both run, both ring, and each can be stopped.
2. "I have no milk" with an allergy or a vegan diet: no button for anything that isn't allowed.
3. A button from an old message, pressed after another dish was started: it changes nothing.
4. A question in Arabic or French that is only half understood: no answer that ignores the other half.
5. Saved cooking from the previous version, or damaged: it still opens.

## Tasks

- [x] **Task 1:** `packages/core/src/timers.ts` and `test/timers.test.ts`: `durationIn(text): number | null` (minutes), `timerAsk(text): TimerAsk | null`, in English, French and Arabic.
- [x] **Task 2:** `packages/core/src/meanwhile.ts` and test: `meanwhile(steps, at): { step: number; uses: Use[]; start: boolean } | null`.
- [x] **Task 3:** `packages/core/src/arabic.ts` and test: `fromArabic(question, catalog): string | null`.
- [x] **Task 4:** `assistant.ts`: `Context.cooking`, `Reply.timer`, `Reply.swaps`, answers for all three.
- [x] **Task 5:** `data/session.ts`: own timers, `withAnswer(session, change, now)`. Bell, alarms and countdowns name them.
- [x] **Task 6:** `voice.ts`, `Chat.tsx`, `Cook.tsx`.
- [x] **Task 7:** `i18n/helper.ts` with a test that asks many questions and finds no English left, README.
- [x] **Task 8:** preview in English and Arabic, self-review against Review Focus, all tests.

## Found while checking

- A timer someone asked for said "time’s up" in English under an Arabic or French name. Fixed, with a test.
- Questions on the helper's own buttons weren't all understood when typed in French or Arabic ("أوقف كل المؤقتات", "l’étape 4"). Fixed. `helper.test.ts` now types every kind of suggested question back.
- "dairy" in Arabic (الألبان) lost its first letters as if they were an article, so that allergy wasn't kept. Fixed, with a test for every allergy group.
- "No cream or butter" still offered milk and butter. A swap that uses anything named as missing is now left out.
- The screen reader's line for a dish ended in an English word in French and Arabic ("وgarlic.."). Older than this stage, fixed with a test.
- On the cooking screen, Cancel and Dismiss sat inside another button, where a screen reader can't reach them. They now stand beside it.
- Not checked: a real phone. Voice commands understand English only, as before.
- Reviewed by the author, not by a fresh reviewer.
