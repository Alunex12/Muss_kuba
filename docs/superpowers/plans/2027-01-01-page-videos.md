# Page Videos Implementation Plan

**Goal:** A recipe read from a link keeps its page's video, with title, length, a play button, and the site's own key moments to tap.

**Architecture:** `packages/core/src/video.ts` finds and describes a video from a page's data or its HTML. It is an optional field on `Draft` and `Recipe`. `apps/mobile/src/ui/Video.tsx` shows it on the recipe screen.

**Spec:** `docs/superpowers/specs/2027-01-01-recipe-intelligence-design.md` (stage 2)

## Global Constraints

- The video is an address and the site's metadata, never the file.
- No invented content: without chapters or a timed transcript from the site, there are no key moments.
- No new packages, no keys, no request to a video service while a recipe is read.
- `packages/core` has no dependencies and no DOM. Every sentence on a screen has French and Arabic.
- Nothing is committed unless the person asks.

## Decisions

- YouTube, Vimeo and Dailymotion open in their own app or site, at the moment tapped. Playing them inside the app needs a web view, a new native package. A plain video file (`mp4`, `m4v`, `mov`, `webm`, `m3u8`) plays on the recipe screen with `expo-video`, which the app already has.
- Any other player opens at its address. Its moments are shown but can't be tapped.
- A page's own data wins: the recipe's `video`, then the only `VideoObject` beside the only recipe. After that, a player in the page, outside comments, ads and menus, when the page holds one recipe.
- Key moments come from `hasPart` clips, from steps that point into the video, from "0:45 Add the onion" lines in the description, or from a timed transcript. A transcript keeps only lines that read like a step, at most 12.
- The add screen names the video and can remove it, because a page's video may be about something else.
- The field is optional, so what people saved before stays valid and `VERSION` stays 6.

## Review Focus

1. A video in an ad, a comment or a "related" block: not taken.
2. Several recipes on one page: no recipe gets another one's video.
3. Hostile or odd addresses (`javascript:`, `blob:`, another host that contains "youtube.com"): refused.
4. Saved recipes from before, and damaged saved data: still open.
5. A video playing when cooking starts: it pauses.

## Tasks

- [x] **Task 1: `video.ts` and its tests (`packages/core/test/video.test.ts`).** `interface Moment { at: number; name: string }`, `interface Video { url: string; title: string; file?: boolean; seconds?: number; moments?: Moment[] }`, `videoAddress(raw: unknown, page: string): { url: string; file?: boolean } | null`, `videoAt(video: Video, at: number): string | null`, `videoSite(video: Video): string`, `clock(seconds: number): string`, `tidyVideo(x: unknown): Video | undefined`, `pageVideo(html: string, page: string): Video | undefined`.
- [x] **Task 2: keep it.** `Draft.video`, `Recipe.video`, `draftsFromPage`, `buildRecipe`, the link reader's text path, sorting again, and saved data.
- [x] **Task 3: show it.** `ui/Video.tsx` on the recipe screen, the note on the add screen, translations, README.
- [x] **Task 4: check.** All tests and types, the preview in English and Arabic with a file and a YouTube link, real pages, and a review against Review Focus.

## Found while checking (2027-01-01)

- Lazy loaders name their attribute differently (`data-cmp-src` on a real page), so any `data-…src` counts.
- Moment names in Arabic or starting with an accent lost letters. Fixed, with a test.
- A player with `background=1` is decoration and is skipped.
- Not checked: playback on a phone. None of the real pages tried listed key moments.
