import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './shellScript';

test('ls passes the first step only', () => {
  assert.deepEqual(run('ls').passes, ['check-files']);
});

test('ls -l and ls -la pass both steps and show the secret file', () => {
  for (const cmd of ['ls -l', 'ls -la', '  ls   -l ']) {
    const r = run(cmd);
    assert.deepEqual(r.passes, ['check-files', 'find-secret']);
    assert.ok(r.output.some((line) => line.includes('blackbox.secret')));
  }
});

test('reading the secret is denied, unknown commands are reported', () => {
  assert.deepEqual(run('cat blackbox.secret').output, ['cat: blackbox.secret: Permission denied']);
  assert.deepEqual(run('rm -rf /').output, ['bash: rm: command not found']);
  assert.equal(run('pwd').passes, undefined);
});
