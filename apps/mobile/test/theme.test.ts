import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { palettes } from '../src/ui/theme.ts';

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };

for (const [name, c] of Object.entries(palettes)) test(`${name}: text reads at 4.5 to 1, and edges of fields and chips at 3 to 1`, () => {
  const text: [string, string, string][] = [
    ['ink', c.ink, c.surface], ['muted', c.muted, c.surface], ['muted on panel', c.muted, c.panel], ['accent', c.accent, c.surface], ['accent on panel', c.accent, c.panel], ['accent on band', c.accent, c.band], ['ink on band', c.ink, c.band], ['ink on tint', c.ink, c.tint],
    ['amber', c.amber, c.surface], ['amber on panel', c.amber, c.panel], ['amber on tint', c.amber, c.tint], ['tomato', c.tomato, c.surface], ['leaf', c.leaf, c.surface], ['header', c.onHeader, c.header], ['button', c.onButton, c.button], ['butter', c.onButter, c.butter],
  ];
  for (const [what, a, b] of text) assert.ok(contrast(a, b) >= 4.5, `${what}: ${contrast(a, b).toFixed(2)}`);
  for (const [what, a, b] of [['outline', c.outline, c.surface], ['chip on header', c.onHeaderLine, c.header]] as const) assert.ok(contrast(a, b) >= 3, `${what}: ${contrast(a, b).toFixed(2)}`);
});

test('fields and chips use the outline color, and nothing to tap is under 48', () => {
  const src = join(import.meta.dirname, '../src');
  for (const f of readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx$/.test(x))) {
    const code = readFileSync(join(src, f), 'utf8');
    assert.doesNotMatch(code, /borderWidth: 2, borderColor: color\.line/, f);
    assert.doesNotMatch(code, /minHeight: 4[0-7]\b/, f);
  }
});

test('every spice has its own drawing', () => {
  const art = readFileSync(join(import.meta.dirname, '../src/ui/art.tsx'), 'utf8');
  const spices = ['salt', 'pepper', 'cumin', 'paprika', 'curry_powder', 'cinnamon', 'oregano', 'turmeric', 'ground_coriander', 'garam_masala', 'chili_flakes', 'zaatar', 'cardamom'];
  const drawn = spices.map((id) => new RegExp(`^  ${id}: (.*)$`, 'm').exec(art)![1]!);
  assert.ok(drawn.every((d) => !/^jar\(/.test(d)));
  assert.equal(new Set(drawn).size, spices.length);
});
