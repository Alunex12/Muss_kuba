import { withNames } from './foods.ts';
import { ingredients } from './ingredients.ts';
import { recipes } from './recipes.ts';
import { substitutions } from './substitutions.ts';
import type { Catalog } from './types.ts';

export * from './types.ts';
export * from './engine.ts';
export * from './names.ts';
export * from './foods.ts';
export * from './allergens.ts';
export * from './nutrition.ts';
export * from './import.ts';
export * from './links.ts';
export * from './clean.ts';
export { clock, tidyVideo, videoAddress, videoAt, videoSite } from './video.ts';
export * from './scan.ts';
export * from './repair.ts';
export * from './layout.ts';
export * from './page.ts';
export * from './prep.ts';
export * from './tasks.ts';
export * from './status.ts';
export * from './search.ts';
export * from './shopping.ts';
export * from './soon.ts';
export * from './exchange.ts';
export * from './voice.ts';
export * from './steak.ts';
export { cueIn, cueNow, cueText } from './cues.ts';
export * from './mood.ts';
export * from './timers.ts';
export * from './meanwhile.ts';
export * from './arabic.ts';
export * from './assistant.ts';

/** Ships with the app so it works offline from the first launch, and seeds the database. */
export const bundledCatalog: Catalog = { version: '2026-12-29.5', ingredients: withNames(ingredients), recipes, substitutions };
export { languageOfText, translateText, type Lang, type Say } from './translate.ts';
