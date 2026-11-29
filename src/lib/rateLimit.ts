import { prisma } from './prisma';

// Fixed-window rate limits kept in Postgres: no extra service, shared by every server instance.
// shortcut: one row per key, so a very busy site would want Redis instead; fine for thousands of students.

export type Limit = { ok: true } | { ok: false; retryAfterSec: number };

export async function rateLimit(key: string, max: number, windowSec: number): Promise<Limit> {
  // Times are UTC, as Prisma stores them; the database also works out the wait, so server clocks don't matter
  const rows = await prisma.$queryRaw<{ count: number; wait: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, (NOW() AT TIME ZONE 'UTC') + make_interval(secs => ${windowSec}))
    ON CONFLICT ("key") DO UPDATE SET
      "count"   = CASE WHEN "RateLimit"."resetAt" < (NOW() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < (NOW() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count", CEIL(EXTRACT(EPOCH FROM ("resetAt" - (NOW() AT TIME ZONE 'UTC'))))::int AS "wait"`;
  // Now and then, drop windows that ended over a day ago
  if (Math.random() < 0.01) {
    prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < (NOW() AT TIME ZONE 'UTC') - INTERVAL '1 day'`.catch(() => {});
  }
  const { count, wait } = rows[0];
  if (count <= max) return { ok: true };
  return { ok: false, retryAfterSec: Math.max(1, wait) };
}

// The visitor's IP: Vercel sets x-forwarded-for itself (the first entry is the client)
export function clientIp(headers: Headers | Record<string, string | string[] | undefined> | undefined): string {
  const get = (name: string) => {
    if (!headers) return undefined;
    if (headers instanceof Headers) return headers.get(name) ?? undefined;
    const v = headers[name];
    return Array.isArray(v) ? v[0] : v;
  };
  return get('x-forwarded-for')?.split(',')[0].trim() || get('x-real-ip') || 'unknown';
}

export function waitMessage(sec: number) {
  return sec >= 120 ? `Too many attempts. Please try again in ${Math.ceil(sec / 60)} minutes.` : `Too many attempts. Please try again in ${sec} seconds.`;
}
