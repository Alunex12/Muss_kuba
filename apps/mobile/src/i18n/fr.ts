import { foodNames, type Unit } from '@musskuba/core';
import { dishes, phrases } from './phrases.ts';
import { de, patterns, together } from './patterns.ts';
import type { Pack } from './tr.ts';

const units: Partial<Record<Unit | 'l', [one: string, many: string]>> = {
  g: ['g', 'g'], ml: ['ml', 'ml'], l: ['l', 'l'], tbsp: ['c. à s.', 'c. à s.'], tsp: ['c. à c.', 'c. à c.'], clove: ['gousse', 'gousses'], can: ['boîte', 'boîtes'], handful: ['poignée', 'poignées'], slice: ['tranche', 'tranches'],
};
const many = (qty: string) => !/^(?:1|1 \d\/\d|\d\/\d)$/.test(qty);

const names = (id: string, one: boolean, unit: string) => {
  const n = foodNames.fr[id]!;
  // "1 boîte de thon", not "de thon en boîte".
  return (one ? n.one : n.many).replace(unit === 'can' ? / en (?:conserve|boîte)$/ : /$^/, '');
};

export const fr: Pack = {
  phrases: Object.fromEntries(phrases.map(([en, t]) => [en, t])),
  dishes: Object.fromEntries(Object.entries(dishes).map(([id, [t]]) => [id, t])),
  patterns: [...patterns, together].map(([re, say]) => [re, say]),
  and: (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`),
  amount(qty, unit, food) {
    const word = unit && unit !== 'pcs' ? units[unit]?.[many(qty) ? 1 : 0] : '';
    const name = food && (food.id ? names(food.id, unit === '' && !many(qty), unit) : food.name);
    return [qty, word, name && (word ? de(name) : name)].filter(Boolean).join(' ');
  },
};

