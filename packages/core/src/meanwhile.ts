import { normalize } from './names.ts';
import type { ResolvedStep, Use } from './types.ts';

export interface Meanwhile {
  /** Which step it is for, from 0. */
  step: number;
  /** What to have ready for it. Nothing that is already in the pan. */
  uses: Use[];
  /** That step says itself that it can go on at the same time. */
  start: boolean;
}

/** Always within reach, so not worth a suggestion of its own. */
const AT_HAND = new Set(['salt', 'pepper', 'oil']);
const BUSY = /\b(?:constantly|continuously|all the time|non ?stop|without stopping|keep (?:stirring|whisking|moving)|sans (?:arret|cesse)|constamment|en permanence)\b|باستمرار|دون توقف|بدون توقف/;
const TOGETHER = /^(?:meanwhile|in the meantime|at the same time|while |pendant ce temps|pendant que|en attendant|entre temps|(?:و)?في (?:هذه|تلك) (?:ال)?اثناء|(?:و)?في نفس (?:ال)?وقت|بينما)/;

/** What can be done while this step cooks by itself. It only names foods of this recipe, and says nothing when there is nothing. */
export function meanwhile(steps: ResolvedStep[], at: number): Meanwhile | null {
  const now = steps[at];
  const next = steps[at + 1];
  if (!now || !next || BUSY.test(normalize(now.text))) return null;
  // Chopping in the first step doesn't put anything in the pan: it still has to be at hand later.
  const used = new Set(steps.slice(0, at + 1).flatMap((s, i) => (i === 0 && s.minutes === undefined ? [] : s.uses.map((u) => u.id))));
  const fresh = (s: ResolvedStep) => s.uses.filter((u) => !used.has(u.id) && !AT_HAND.has(u.id));
  if (TOGETHER.test(normalize(next.text))) return { step: at + 1, uses: fresh(next), start: true };
  for (let i = at + 1; i < steps.length; i += 1) { const uses = fresh(steps[i]!); if (uses.length) return { step: i, uses, start: false }; }
  return null;
}
