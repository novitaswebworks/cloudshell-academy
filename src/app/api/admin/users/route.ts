import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeEmail } from '@/lib/credentials';

async function admin() {
  const session = await getServerSession(authOptions);
  return session?.user?.role === 'ADMIN' ? session.user : null;
}

export async function GET() {
  try {
    if (!(await admin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [users, done, lastActive] = await Promise.all([
      prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      prisma.userProgress.groupBy({ by: ['userId'], where: { completed: true }, _count: { _all: true } }),
      prisma.userProgress.groupBy({ by: ['userId'], _max: { updatedAt: true } }),
    ]);
    const doneBy = new Map(done.map((d) => [d.userId, d._count._all]));
    const activeBy = new Map(lastActive.map((d) => [d.userId, d._max.updatedAt]));

    return NextResponse.json({
      success: true,
      users: users.map((u) => ({ ...u, lessonsDone: doneBy.get(u.id) ?? 0, lastActive: activeBy.get(u.id) ?? null })),
    });
  } catch (error) {
    console.error('Admin users fetch error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// Change a user's role, or correct their email (e.g. a typo at sign-up)
export async function PATCH(req: Request) {
  try {
    const me = await admin();
    if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { userId, role, email: rawEmail } = await req.json();
    if (!userId || (!role && !rawEmail)) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    if (role) {
      if (!['STUDENT', 'ADMIN'].includes(role)) {
        return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
      }
      // An admin removing their own access could leave the site with no admin at all
      if (userId === me.id && role !== 'ADMIN') {
        return NextResponse.json({ error: 'You cannot remove your own admin role.' }, { status: 400 });
      }
      const updated = await prisma.user.update({ where: { id: userId }, data: { role }, select: { id: true, role: true } });
      return NextResponse.json({ success: true, user: updated });
    }

    const email = normalizeEmail(rawEmail);
    if (!email) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    const taken = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, NOT: { id: userId } } });
    if (taken) return NextResponse.json({ error: 'Another account already uses this email.' }, { status: 409 });
    const updated = await prisma.user.update({ where: { id: userId }, data: { email }, select: { id: true, email: true } });
    return NextResponse.json({ success: true, user: updated });
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    // Prevent self-deletion
    if (userId === session.user.id) {
      return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 });
    }

    // Relations have no ON DELETE CASCADE, so remove dependent rows first or the delete fails
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { OR: [{ authorId: userId }, { discussion: { authorId: userId } }] } }),
      prisma.discussion.deleteMany({ where: { authorId: userId } }),
      prisma.achievement.deleteMany({ where: { userId } }),
      prisma.userProgress.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin user delete error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
