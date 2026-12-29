import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundledCatalog, createEngine, defaultPreferences as prefs, tasksIn } from '../src/index.ts';

const engine = createEngine(bundledCatalog);
const everything = bundledCatalog.ingredients.map((i) => i.id);
const steps = (id: string) => engine.steps(engine.resolve(engine.recipe(id)!, everything, prefs));

test('"For this step" lists every ingredient the step names', () => {
  for (const r of bundledCatalog.recipes) {
    const dish = engine.resolve(r, everything, prefs);
    engine.steps(dish).forEach((s, i) => {
      const named = [...r.steps[i]!.text.replace(/\[(\w+)\|([^\]]*)\]/g, (_, id, inner) => (dish.lines.find((l) => l.line.id === id)!.amounts.length ? inner : '')).matchAll(/\{(\w+)(?:\*!?|\+)?(?:=[^}]*)?\}/g)].map((m) => m[1]!);
      const ids = s.uses.map((u) => u.id);
      for (const id of named) for (const a of dish.lines.find((l) => l.line.id === id)!.amounts) assert.ok(ids.includes(a.id), `${r.id} ${i + 1}: ${a.id}`);
      assert.equal(new Set(ids).size, ids.length, `${r.id} ${i + 1} lists something twice`);
    });
  }
  assert.deepEqual(steps('chicken-rice')[3]!.uses.map((u) => u.id), ['rice', 'stock', 'salt']);
});

test('a share of an ingredient is never shown as all of it', () => {
  const salt = steps('chicken-rice').flatMap((s) => s.uses.filter((u) => u.id === 'salt'));
  assert.deepEqual(salt.map((u) => [u.share, u.known]), [['half', true], ['the rest', false]]);
  assert.equal(steps('chicken-rice')[3]!.uses[0]!.known, true);
});

test('step 1 becomes one job per line, and nothing is lost', () => {
  assert.deepEqual(steps('shakshuka')[0]!.tasks, ['Peel and finely chop 1 onion.', 'Slice 1 bell pepper.', 'Mince 3 cloves of garlic.']);
  assert.deepEqual(tasksIn('Peel 2 potatoes and cut into 2 cm cubes.'), []);
  const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\d½¼¾⅓⅔ ]/gu, '').replace(/ and /g, ' ').replace(/\s+/g, ' ').trim();
  for (const r of bundledCatalog.recipes) { const [s] = steps(r.id); if (s!.tasks) assert.equal(bare(s!.tasks.join(' ')), bare(s!.text), r.id); }
});
