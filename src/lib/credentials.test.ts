import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, normalizeEmail, passwordProblem } from './credentials';

test('emails are trimmed and lower-cased; junk is refused', () => {
  assert.equal(normalizeEmail('  Asha@Example.COM '), 'asha@example.com');
  for (const bad of ['', 'asha', 'asha@', '@x.io', 'a b@x.io', 'a@x', 42, null]) assert.equal(normalizeEmail(bad), null);
});

test('passwords: 8+ chars, letters plus a number or symbol, at most 72 bytes', () => {
  assert.equal(passwordProblem('hunter22'), null);
  assert.equal(passwordProblem('open sesame!'), null);
  assert.match(passwordProblem('short1')!, /8 characters/);
  assert.match(passwordProblem('onlyletters')!, /number or symbol/);
  assert.match(passwordProblem('12345678')!, /number or symbol/);
  assert.match(passwordProblem('a1' + 'é'.repeat(40))!, /72/); // 82 bytes
  assert.ok(passwordProblem(undefined));
});

test('names lose control characters and are capped at 60', () => {
  assert.equal(cleanName(' Ravi\u0000 Kumar\n'), 'Ravi Kumar');
  assert.equal(cleanName('x'.repeat(100))!.length, 60);
  assert.equal(cleanName('   '), null);
});
