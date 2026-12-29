import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Yoga, { Align, Edge, FlexDirection, Gutter, MeasureMode } from 'yoga-layout';
import { migrate, tidy, VERSION } from '../src/data/migrate.ts';

test('the first launch never shows to anyone who already uses the app', () => {
  for (const v of [0, 1, 2, 3]) for (const saved of [{ pantry: ['egg'] }, { pantry: [] }, { pantry: [], welcome: true }, {}]) {
    assert.equal(migrate(saved, v).welcome, false, `version ${v}`);
  }
  assert.equal(tidy({ pantry: [], welcome: true }).welcome, true, 'a new user who closed the app halfway is asked again');
});

test('an update fills “Recently used” from the kitchen and starts with an empty list', () => {
  const s = migrate({ pantry: ['egg', 'rice', 'onion'] }, 3);
  assert.deepEqual(s.recent, ['onion', 'rice', 'egg']); assert.deepEqual(s.shopping, []); assert.deepEqual(s.pantry, ['egg', 'rice', 'onion']);
});

test('a damaged shopping list loses the damaged parts only', () => {
  const good = { id: 'egg', from: [{ recipeId: 'x', amounts: [{ qty: 2, unit: 'pcs' }] }], done: true };
  const s = migrate({ pantry: ['egg'], shopping: [good, null, 5, { id: 'rice' }, { id: 4, from: [] }, { id: 'onion', from: [{ recipeId: 'x', amounts: [{ qty: 'two', unit: 'pcs' }] }], done: 'yes' }] }, VERSION);
  assert.deepEqual(s.shopping, [good, { id: 'onion', from: [{ recipeId: 'x', amounts: [] }], done: false }]);
  for (const bad of [null, 'x', 3, {}]) assert.deepEqual(migrate({ pantry: ['egg'], shopping: bad, recent: bad }, VERSION).pantry, ['egg']);
});

/** Text the way a phone measures it: words that don't fit go to the next line. */
function text(words: string, char: number, line: number) {
  const n = Yoga.Node.create();
  n.setMeasureFunc((w, mode) => {
    if (mode === MeasureMode.Undefined) return { width: words.length * char, height: line };
    let lines = 1, x = 0, widest = 0;
    for (const word of words.split(' ')) { const l = word.length * char; if (x && x + char + l > w) { lines++; x = l; } else x += (x ? char : 0) + l; widest = Math.max(widest, x); }
    return { width: mode === MeasureMode.Exactly ? w : Math.min(widest, w), height: lines * line };
  });
  return n;
}

test('Kitchen helper: dish names fit inside their cards on a phone', () => {
  const source = readFileSync(new URL('../src/screens/Chat.tsx', import.meta.url), 'utf8');
  assert.match(source, /m\.dishes\?\.length && s\.wide/);
  const width = Number(/wide: \{ width: '(\d+)%' \}/.exec(source)![1]);
  for (const screen of [320, 360, 393, 430]) {
    const root = Yoga.Node.create(); root.setWidth(screen); root.setPadding(Edge.All, 20);
    const bubble = Yoga.Node.create(); bubble.setAlignSelf(Align.FlexStart); bubble.setWidthPercent(width); bubble.setMaxWidthPercent(92); bubble.setPadding(Edge.Horizontal, 16); root.insertChild(bubble, 0);
    bubble.insertChild(text('Here are 3 dishes:', 7.4, 23), 0);
    const card = Yoga.Node.create(); card.setFlexDirection(FlexDirection.Row); card.setAlignItems(Align.Center); card.setGap(Gutter.All, 8); card.setMinHeight(56); card.setPadding(Edge.Horizontal, 12); card.setPadding(Edge.Vertical, 8); bubble.insertChild(card, 1);
    const column = Yoga.Node.create(); column.setFlexGrow(1); column.setFlexShrink(1); card.insertChild(column, 0);
    const parts = [text('Vegetable fried rice', 8.6, 22), text('20 minutes, you have everything', 6.6, 19)]; parts.forEach((p, i) => column.insertChild(p, i));
    const arrow = Yoga.Node.create(); arrow.setWidth(20); arrow.setHeight(20); card.insertChild(arrow, 1);
    root.calculateLayout(screen, undefined);
    const need = parts.reduce((h, p) => h + p.getComputedHeight(), 0);
    assert.ok(card.getComputedHeight() >= need + 16, `${screen}: card ${card.getComputedHeight()}, text ${need}`);
    assert.ok(column.getComputedWidth() > screen * 0.5, `${screen}: the text column is ${column.getComputedWidth()} wide`);
  }
});
