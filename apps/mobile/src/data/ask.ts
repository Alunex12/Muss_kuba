import { answer, dayOf, type Reply } from '@musskuba/core';
import { answered } from './session';
import { useApp } from './store';

/** Where the question was asked: the dish and the step on screen. */
export interface Where { recipeId?: string; step?: number; servings?: number }

/**
 * Asks the helper and does what was asked of the timers. Everything else waits for a button.
 * `heard` is for the microphone: what it didn't understand was probably not meant for it, so nothing happens. `offered` is a tapped suggestion.
 */
export function askHelper(question: string, { recipeId, step, servings }: Where, how?: 'heard' | 'offered'): Reply | null {
  const { engine, pantry, prefs, soon, chat, chatAbout, cooking, setCooking } = useApp.getState();
  const now = Date.now();
  const reply = answer(question, {
    engine, pantry, prefs, soon, seed: now, today: dayOf(now),
    ...(recipeId ? { recipeId } : {}), ...(step !== undefined ? { step } : {}), ...(servings ? { servings } : {}), ...(chatAbout ? { about: chatAbout } : {}), ...(cooking ? { cooking: { ...cooking, now } } : {}),
  });
  if (how === 'heard' && reply.lost) return null;
  if (reply.timer && cooking) setCooking(answered(cooking, reply.timer, now));
  useApp.setState({ chat: [...chat, { from: 'me' as const, text: question, ...(how === 'offered' ? { offered: true as const } : {}) }, { from: 'helper' as const, ...reply }].slice(-60), chatAbout: reply.about });
  return reply;
}
