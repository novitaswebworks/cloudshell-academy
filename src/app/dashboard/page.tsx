import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Metadata } from 'next';
import { CourseMark } from '@/components/CourseMark';
import { sortCourses } from '@/lib/courseCatalog';

export const metadata: Metadata = {
  title: "My learning",
  description: "Pick up your courses where you left off."
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login?callbackUrl=%2Fdashboard');
  }

  const [courses, progress] = await Promise.all([
    prisma.course.findMany({
      where: { published: true },
      include: {
        modules: {
          orderBy: { order: 'asc' },
          include: { lessons: { orderBy: { order: 'asc' }, select: { id: true, slug: true, title: true } } },
        },
      },
    }),
    // Any lesson with a passed step counts as started; the latest one tells us where they left off
    prisma.userProgress.findMany({
      where: { userId: session.user.id, OR: [{ completed: true }, { completedSteps: { isEmpty: false } }] },
      select: { lessonId: true, completed: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const finished = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const touched = new Set(progress.map((p) => p.lessonId));

  const rows = sortCourses(courses).map((course) => {
    const lessons = course.modules.flatMap((m) => m.lessons);
    return {
      slug: course.slug,
      title: course.title,
      total: lessons.length,
      done: lessons.filter((l) => finished.has(l.id)).length,
      started: lessons.some((l) => touched.has(l.id)),
      next: lessons.find((l) => !finished.has(l.id)),
      lessonIds: new Set(lessons.map((l) => l.id)),
    };
  });

  const latest = progress[0] && rows.find((r) => r.lessonIds.has(progress[0].lessonId) && r.next);
  const lessonsDone = rows.reduce((n, r) => n + r.done, 0);
  const firstName = session.user.name?.split(' ')[0];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-neutral-950 pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="pb-10 pt-14">
          <h1 className="text-[clamp(32px,4vw,48px)] font-semibold tracking-tight text-white">
            {firstName ? `Welcome back, ${firstName}` : 'My learning'}
          </h1>
          <p className="mt-3 text-lg text-neutral-300">
            {lessonsDone === 0
              ? 'You have not finished a lesson yet. Pick a first course below.'
              : `${lessonsDone} ${lessonsDone === 1 ? 'lesson' : 'lessons'} finished so far.`}
          </p>
        </header>

        {latest?.next ? (
          <section aria-labelledby="continue-title" className="grid bg-neutral-900 md:grid-cols-[240px_1fr]">
            <CourseMark slug={latest.slug} className="h-32 md:h-auto" />
            <div className="p-6 md:p-8">
              <h2 id="continue-title" className="text-sm text-neutral-400">Pick up where you left off</h2>
              <p className="mt-2 text-2xl font-semibold text-white">{latest.next.title}</p>
              <p className="mt-1 text-neutral-300">{latest.title}</p>
              <div className="mt-6 flex max-w-lg items-center gap-3" aria-label={`${latest.done} of ${latest.total} lessons completed`}>
                <div className="h-1.5 flex-1 bg-neutral-700">
                  <div className="h-full bg-brand-400" style={{ width: `${(latest.done / Math.max(latest.total, 1)) * 100}%` }} />
                </div>
                <span className="text-sm tabular-nums text-neutral-300">{latest.done} of {latest.total} lessons</span>
              </div>
              <Link
                href={`/courses/${latest.slug}/lessons/${latest.next.slug}`}
                className="mt-6 inline-block bg-brand-600 px-6 py-3.5 font-medium text-white transition-colors hover:bg-brand-500"
              >
                Continue lesson
              </Link>
            </div>
          </section>
        ) : (
          <section className="bg-neutral-900 p-8">
            <h2 className="text-2xl font-semibold text-white">Where to start</h2>
            <p className="mt-2 max-w-xl text-neutral-300">
              New to programming? Start with Python. Heading into DevOps? Start with the Linux shell, which every other
              DevOps course builds on. Each first lesson takes a few minutes.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/courses/python-foundations" className="inline-block bg-brand-600 px-6 py-3.5 font-medium text-white transition-colors hover:bg-brand-500">
                Start with Python
              </Link>
              <Link href="/courses/linux-basics" className="inline-block bg-neutral-800 px-6 py-3.5 font-medium text-white transition-colors hover:bg-neutral-700">
                Start with Linux
              </Link>
            </div>
          </section>
        )}

        <section className="mt-14" aria-labelledby="all-title">
          <h2 id="all-title" className="text-xl font-semibold text-white">All courses</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {rows.map((r) => (
              <li key={r.slug} className="grid grid-cols-[96px_1fr] bg-neutral-900">
                <CourseMark slug={r.slug} className="!p-3" />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/courses/${r.slug}`} className="font-medium text-white underline-offset-4 hover:underline">
                      {r.title}
                    </Link>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1 flex-1 bg-neutral-700">
                        <div className="h-full bg-brand-400" style={{ width: `${(r.done / Math.max(r.total, 1)) * 100}%` }} />
                      </div>
                      <span className="text-[13px] tabular-nums text-neutral-400">{r.done}/{r.total}</span>
                    </div>
                  </div>
                  <Link
                    href={r.next ? `/courses/${r.slug}/lessons/${r.next.slug}` : `/courses/${r.slug}`}
                    className="text-sm font-medium text-brand-300 underline-offset-4 hover:underline"
                  >
                    {!r.next ? 'Review' : r.started ? 'Continue' : 'Start'}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
