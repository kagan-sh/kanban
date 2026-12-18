import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the board command is advertised on a key no host shortcut takes', async () => {
  const manifest = JSON.parse(await readFile(new URL('./kagan.json', import.meta.url), 'utf8'));
  const board = manifest.commands.find((command) => command.id === 'open-board');
  assert.equal(board?.key, 'secondary-shift-u');
});
