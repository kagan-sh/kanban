import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('manifest command keys are unique and open-board uses secondary-shift-u', async () => {
  const manifest = JSON.parse(await readFile(new URL('./kagan.json', import.meta.url), 'utf8'));
  const keys = manifest.commands.map((command) => command.key);
  for (const key of keys) {
    assert.equal(typeof key, 'string');
    assert.ok(key.length > 0);
  }
  assert.equal(new Set(keys).size, keys.length);
  const board = manifest.commands.find((command) => command.id === 'open-board');
  assert.equal(board?.key, 'secondary-shift-u');
  assert.ok(!keys.includes('cmd-shift-k'));
});
