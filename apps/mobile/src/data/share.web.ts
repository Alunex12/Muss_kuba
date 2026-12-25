import type { Incoming } from './store';

/** Browsers have no share sheet entry for this app. */
export function useShared(_open: (i: Incoming) => void) {}
