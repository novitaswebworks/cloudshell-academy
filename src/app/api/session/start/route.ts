import { NextResponse, after } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { orchestrator, labForCourse, labShell } from '@/lib/orchestrator';
import { readLesson, startLessonCommand } from '@/lib/lessons';
import { prisma } from '@/lib/prisma';
import { isCapacityError, stopOtherLabs } from '@/lib/cloudLabs';
import { rateLimit, waitMessage } from '@/lib/rateLimit';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { lessonId, force } = await req.json();
    const userId = session.user.id;

    // Each start can create a lab (real credit online): 30 an hour per student is plenty for normal use
    const limit = await rateLimit(`lab-start:${userId}`, 30, 3600);
    if (!limit.ok) {
      return NextResponse.json({ error: waitMessage(limit.retryAfterSec) }, { status: 429 });
    }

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

    let started;
    try {
      started = await orchestrator.startSession({ sessionId, userId, ...lab });
    } catch (e) {
      if (!isCapacityError(e)) throw e;
      console.error('Lab capacity reached:', (e as Error).message);
      return NextResponse.json({ error: 'All practice labs are busy right now. Please try again in a few minutes.' }, { status: 503 });
    }
    const { containerId, terminalToken } = started;
    // Online, a student runs one lab at a time: stop their other courses' labs after replying
    if (process.env.LAB_BACKEND === 'cloud') after(() => stopOtherLabs(userId, sessionId));

    // Mark where this lesson starts in the shell history and prepare its files (setup must be safe to repeat)
    const { setup } = await readLesson(lesson.contentPath);
    const prepared = await orchestrator.execCommand(containerId, [labShell(lab.image), '-c', startLessonCommand(lesson.slug, setup)]);
    if (prepared.exitCode !== 0) {
      console.error(`Lesson setup failed for ${lesson.slug}:`, prepared.output.slice(0, 500));
    }

    return NextResponse.json({ success: true, containerId, terminalToken });
  } catch (error) {
    console.error('Failed to start session:', error);
    // Internal details stay in the server log
    return NextResponse.json({ error: 'The lab could not start. Please try again.' }, { status: 500 });
  }
}
