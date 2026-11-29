import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { orchestrator, labForCourse, labShell } from '@/lib/orchestrator';
import { readLesson, stepCheckCommand } from '@/lib/lessons';
import { mergeCompletedSteps } from '@/lib/progress';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { lessonId, stepId } = await req.json();
    const userId = session.user.id;
    // 1. Find the lesson to get the content path and course slug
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

    // 2. Read the lesson's steps and find how this one is checked
    const { steps } = await readLesson(lesson.contentPath);
    const step = steps.find((s) => s.id === stepId);
    if (!step) {
      return NextResponse.json({ error: 'Step not found' }, { status: 404 });
    }

    const checkCmd = stepCheckCommand(step, lesson.slug);
    if (!checkCmd) {
      return NextResponse.json({ success: false, message: 'No check is defined for this step.' });
    }

    const lab = labForCourse(courseSlug);

    // 3. Run the check in the student's container
    const containerId = await orchestrator.ensureLab({ sessionId, userId, ...lab });
    const result = await orchestrator.execCommand(containerId, [labShell(lab.image), '-c', checkCmd]);

    if (result.exitCode !== 0) {
      return NextResponse.json({
        success: false,
        message: result.timedOut
          ? 'The check took too long. Is a command still running?'
          : step.ranCommand
            ? `Not yet: run ${step.ranCommand.split('\n')[0]} in the terminal first.`
            : 'Not quite yet. Check the step and try again!',
        output: result.output,
      });
    }

    // 5. Record the passed step; the lesson is complete only once every step has passed
    const existing = await prisma.userProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });
    const { completedSteps, lessonComplete } = mergeCompletedSteps(
      existing?.completedSteps ?? [],
      stepId,
      steps.map((s) => s.id),
    );

    await prisma.userProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: { completedSteps, completed: lessonComplete || existing?.completed, score: lessonComplete ? 100 : existing?.score },
      create: { userId, lessonId, completedSteps, completed: lessonComplete, score: lessonComplete ? 100 : 0 },
    });

    if (lessonComplete) {
      const achievementType = `${courseSlug.split('-')[0].toUpperCase()} Operative`;
      const achievementDesc = `Completed mission: ${lesson.title}`;
      const existingAch = await prisma.achievement.findFirst({
        where: { userId, type: achievementType, description: achievementDesc },
      });
      if (!existingAch) {
        await prisma.achievement.create({
          data: { userId, type: achievementType, description: achievementDesc },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: lessonComplete ? 'Lesson complete!' : 'Step completed!',
      completedSteps,
      lessonComplete,
      output: result.output,
    });

  } catch (error) {
    console.error('Evaluation error:', error);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
