import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimit, clientIp } from './rateLimit';
import { prisma } from './prisma';

const key = `test:${Date.now()}`;
after(async () => { await prisma.rateLimit.deleteMany({ where: { key: { startsWith: key } } }); await prisma.$disconnect(); });

test('allows up to max in a window, then refuses with a wait time', async () => {
  for (let i = 0; i < 3; i++) assert.deepEqual(await rateLimit(key, 3, 60), { ok: true });
  const blocked = await rateLimit(key, 3, 60);
  assert.equal(blocked.ok, false);
  assert.ok(!blocked.ok && blocked.retryAfterSec > 0 && blocked.retryAfterSec <= 60);
});

test('a new window starts once the old one ends', async () => {
  const k = `${key}:short`;
  await rateLimit(k, 1, 1);
  assert.equal((await rateLimit(k, 1, 1)).ok, false);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal((await rateLimit(k, 1, 1)).ok, true);
});

test('parallel requests are counted exactly', async () => {
  const k = `${key}:race`;
  const results = await Promise.all(Array.from({ length: 10 }, () => rateLimit(k, 5, 60)));
  assert.equal(results.filter((r) => r.ok).length, 5);
});

test('client IP is the first x-forwarded-for entry', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' })), '1.2.3.4');
  assert.equal(clientIp({ 'x-real-ip': '5.6.7.8' }), '5.6.7.8');
  assert.equal(clientIp(undefined), 'unknown');
});
