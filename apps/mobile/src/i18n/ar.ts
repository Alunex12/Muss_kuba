import { foodNames, type Unit } from '@musskuba/core';
import { dishes, phrases } from './phrases.ts';
import { patterns, together } from './patterns.ts';
import type { Pack } from './tr.ts';

/** One, and 3 to 10 of it. Two is written with the number and the word for one, as recipes do. */
const units: Partial<Record<Unit | 'l', [one: string, few: string]>> = {
  g: ['غ', 'غ'], ml: ['مل', 'مل'], l: ['لتر', 'لترات'], tbsp: ['ملعقة كبيرة', 'ملاعق كبيرة'], tsp: ['ملعقة صغيرة', 'ملاعق صغيرة'], clove: ['فص', 'فصوص'], can: ['علبة', 'علب'], handful: ['حفنة', 'حفنات'], slice: ['شريحة', 'شرائح'],
};
/** What one piece of something is called. */
const pieces: Record<string, string> = { حبة: 'حبات', رأس: 'رؤوس', قطعة: 'قطع', رغيف: 'أرغفة', شريحة: 'شرائح', عود: 'أعواد', بيضة: 'بيضات' };
const few = (qty: string) => { const n = Number(qty) % 100; return n >= 3 && n <= 10; };

export const ar: Pack = {
  phrases: Object.fromEntries(phrases.map(([en, , t]) => [en, t])),
  dishes: Object.fromEntries(Object.entries(dishes).map(([id, [, t]]) => [id, t])),
  patterns: [...patterns, together].map(([re, , say]) => [re, say]),
  and: (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join('، ')} و${l.at(-1)}`),
  amount(qty, unit, food) {
    const it = food?.id ? foodNames.ar[food.id] : undefined;
    const name = it ? it.name.replace(unit === 'can' ? / معلبة$/ : /$^/, '') : food?.name ?? '';
    if (unit && unit !== 'pcs') return [qty, units[unit]![few(qty) ? 1 : 0], name].filter(Boolean).join(' ');
    if (!it) return `${qty} ${name}`.trim();
    const piece = it.piece ?? 'حبة';
    return `${qty} ${few(qty) ? pieces[piece] : piece}${piece === 'بيضة' ? '' : ` ${name}`}`;
  },
};
