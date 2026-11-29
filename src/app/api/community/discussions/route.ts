import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function GET() {
  try {
    const discussions = await prisma.discussion.findMany({
      include: {
        author: {
          select: {
            name: true,
          },
        },
        _count: {
          select: {
            comments: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json(discussions);
  } catch (error) {
    console.error('Fetch discussions error:', error);
    return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { title, content } = await req.json();

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    if (String(title).length > 200 || String(content).length > 10000) {
      return NextResponse.json({ error: 'Title or content is too long' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const discussion = await prisma.discussion.create({
      data: {
        title,
        content,
        authorId: user.id,
      },
    });

    return NextResponse.json(discussion);
  } catch (error) {
    console.error('Create discussion error:', error);
    return NextResponse.json({ error: 'Failed to create discussion' }, { status: 500 });
  }
}
