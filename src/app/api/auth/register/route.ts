import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { cleanName, normalizeEmail, passwordProblem } from '@/lib/credentials';
import { clientIp, rateLimit, waitMessage } from '@/lib/rateLimit';

export async function POST(req: Request) {
  try {
    // At most 5 new accounts per hour from one address, so bots can't flood sign-ups or burn lab credit
    const limit = await rateLimit(`register:${clientIp(req.headers)}`, 5, 3600);
    if (!limit.ok) {
      return NextResponse.json({ error: waitMessage(limit.retryAfterSec) }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
    }

    const body = await req.json().catch(() => ({}));
    // A hidden form field people never see; bots that fill every field get a fake success
    if (body.website) return NextResponse.json({ success: true });

    const name = cleanName(body.name);
    const email = normalizeEmail(body.email);
    if (!name) return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    const problem = passwordProblem(body.password);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });

    const existingUser = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(body.password, 12), role: 'STUDENT' },
    });
    return NextResponse.json({ success: true, user: { id: user.id, email: user.email } });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
