import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

/**
 * TypeScript accepts `import X from 'package'` for some packages that have no default export. X is then undefined on the phone,
 * which once broke every photo and video. This opens each package and looks for the names the app imports.
 */
const src = join(import.meta.dirname, '../src');
const from = createRequire(join(src, 'x.ts'));
test('packages really export what the app imports from them', () => {
  let checked = 0;
  for (const f of readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x))) {
    const code = readFileSync(join(src, f), 'utf8');
    for (const [, names, pkg] of code.matchAll(/^import (?!type)([^;]*?) from '((?:expo-|@react-native-async)[\w/-]+)';/gm)) {
      const dir = dirname(from.resolve(`${pkg}/package.json`));
      const meta = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { main?: string; module?: string };
      const read = (file: string): string => {
        const text = readFileSync(file, 'utf8');
        return text + [...text.matchAll(/export \* from '(\.[^']+)'/g)].map(([, p]) => { for (const e of ['.js', '/index.js', '']) try { return read(join(dirname(file), p! + e)); } catch { /* next */ } return ''; }).join('\n');
      };
      const main = [meta.module, meta.main].filter(Boolean).map((m) => join(dir, m!)).map((m) => (/\.\w+$/.test(m) ? m : `${m}.js`)).find((m) => { try { readFileSync(m); return true; } catch { return false; } });
      assert.ok(main, pkg);
      const text = read(main);
      const [, one, list] = /^(\w+)?(?:\s*,?\s*(?:\{([^}]*)\}|\* as \w+))?$/.exec(names!.replace(/\s+/g, ' '))!;
      if (one) { assert.match(text, /export default|as default|exports\.default|"default"/, `${f}: ${pkg} has no default export`); checked += 1; }
      for (const n of (list ?? '').split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type '))) { assert.match(text, new RegExp(`\\b${n.split(' as ')[0]}\\b`), `${f}: ${pkg} has no ${n}`); checked += 1; }
    }
  }
  assert.ok(checked > 10, String(checked));
});
