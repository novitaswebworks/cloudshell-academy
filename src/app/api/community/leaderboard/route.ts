import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Rank in the database so the top 10 is the real top 10 across all users
    const top = await prisma.userProgress.groupBy({
      by: ['userId'],
      _sum: { score: true },
      orderBy: { _sum: { score: 'desc' } },
      take: 10,
    });

    const users = await prisma.user.findMany({
      where: { id: { in: top.map((t) => t.userId) } },
      select: { id: true, name: true, _count: { select: { achievements: true } } },
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    const formattedLeaderboard = top.map((t) => ({
      id: t.userId,
      name: byId.get(t.userId)?.name || 'Anonymous',
      totalScore: t._sum.score ?? 0,
      achievementCount: byId.get(t.userId)?._count.achievements ?? 0,
    }));

    return NextResponse.json(formattedLeaderboard);
  } catch (error) {
    console.error('Leaderboard error:', error);
    return NextResponse.json({ error: 'Failed to fetch leaderboard' }, { status: 500 });
  }
}
