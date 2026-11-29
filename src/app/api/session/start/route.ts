import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { orchestrator, labForCourse, labShell } from '@/lib/orchestrator';
import { readLesson, startLessonCommand } from '@/lib/lessons';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { lessonId, force } = await req.json();
    const userId = session.user.id;

    // Fetch the lesson to get the associated course slug
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    }

    const courseSlug = lesson.module.course.slug;
    const sessionId = `${userId}-${courseSlug}`;

    if (force) {
      await orchestrator.resetSession(sessionId);
    }

    const lab = labForCourse(courseSlug);

    const { containerId, terminalToken } = await orchestrator.startSession({ sessionId, userId, ...lab });

    // Mark where this lesson starts in the shell history and prepare its files (setup must be safe to repeat)
    const { setup } = await readLesson(lesson.contentPath);
    const prepared = await orchestrator.execCommand(containerId, [labShell(lab.image), '-c', startLessonCommand(lesson.slug, setup)]);
    if (prepared.exitCode !== 0) {
      console.error(`Lesson setup failed for ${lesson.slug}:`, prepared.output.slice(0, 500));
    }

    return NextResponse.json({ success: true, containerId, terminalToken });
  } catch (error) {
    console.error('Failed to start session:', error);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
