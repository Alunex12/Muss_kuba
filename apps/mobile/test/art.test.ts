import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { bundledCatalog } from '../../../packages/core/src/index.ts';

test('every ingredient has its own drawing', () => {
  const code = readFileSync(join(import.meta.dirname, '../src/ui/art.tsx'), 'utf8');
  for (const { id } of bundledCatalog.ingredients) assert.match(code, new RegExp(`^  ${id}: `, 'm'), id);
});
