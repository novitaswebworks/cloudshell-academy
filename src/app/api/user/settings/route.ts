import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import { cleanName, normalizeEmail, passwordProblem } from '@/lib/credentials';
import { rateLimit, waitMessage } from '@/lib/rateLimit';

async function signedInUser() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ? session.user.id : null;
}

// Password-protected changes: limited per account, so a stolen session can't brute-force the password here
async function checkPassword(userId: string, password: unknown) {
  const limit = await rateLimit(`settings-pw:${userId}`, 10, 15 * 60);
  if (!limit.ok) return { error: waitMessage(limit.retryAfterSec), status: 429 };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: 'Account not found', status: 404 };
  if (typeof password !== 'string' || !(await bcrypt.compare(password, user.password))) {
    return { error: 'Your current password is not correct.', status: 400 };
  }
  return { user };
}

// Name
export async function POST(req: Request) {
  try {
    const userId = await signedInUser();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const name = cleanName((await req.json()).name);
    if (!name || name.length < 2) {
      return NextResponse.json({ error: 'Use at least 2 characters for your name.' }, { status: 400 });
    }
    const updatedUser = await prisma.user.update({ where: { id: userId }, data: { name } });
    return NextResponse.json({ success: true, user: { name: updatedUser.name } });
  } catch (error) {
    console.error('Settings update error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

// Password
export async function PATCH(req: Request) {
  try {
    const userId = await signedInUser();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { currentPassword, newPassword } = await req.json();
    const problem = passwordProblem(newPassword);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });

    const checked = await checkPassword(userId, currentPassword);
    if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: checked.status });

    await prisma.user.update({ where: { id: userId }, data: { password: await bcrypt.hash(newPassword, 12) } });
    return NextResponse.json({ success: true, message: 'Password changed.' });
  } catch (error) {
    console.error('Password change error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

// Email: needs the current password, since the email is what you sign in with
export async function PUT(req: Request) {
  try {
    const userId = await signedInUser();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { newEmail, currentPassword } = await req.json();
    const email = normalizeEmail(newEmail);
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });

    const checked = await checkPassword(userId, currentPassword);
    if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: checked.status });
    if (checked.user.email.toLowerCase() === email) {
      return NextResponse.json({ error: 'That is already your email address.' }, { status: 400 });
    }

    const taken = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, NOT: { id: userId } } });
    if (taken) return NextResponse.json({ error: 'Another account already uses this email.' }, { status: 409 });

    await prisma.user.update({ where: { id: userId }, data: { email } });
    return NextResponse.json({ success: true, email });
  } catch (error) {
    console.error('Email change error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
