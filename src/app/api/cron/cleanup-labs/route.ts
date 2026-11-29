import { NextResponse } from 'next/server';
import { deleteIdleLabs } from '@/lib/cloudLabs';

// Daily (vercel.json "schedules"): delete cloud labs unused for a week so the account stays under Docker's
// stored-sandbox limit. A public path, so it only runs with the CRON_SECRET Vercel's scheduler sends.
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  if (process.env.LAB_BACKEND !== 'cloud') return NextResponse.json({ skipped: 'not using cloud labs' });
  return NextResponse.json(await deleteIdleLabs(Number(process.env.LAB_KEEP_DAYS ?? 7)));
}
