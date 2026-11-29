import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Metadata } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { CourseMark } from '@/components/CourseMark';
import { TRACKS, courseLook, sortCourses, stepCounts } from '@/lib/courseCatalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Courses: Python, SQL, Linux and DevOps",
  description: "Hands-on courses in Python, SQL, Linux, Bash, Git, Docker, GitHub Actions, AWS and Terraform. Every lesson runs in your own Linux container in the browser."
};

export default async function CoursesPage() {
  const session = await getServerSession(authOptions);
  const courses = sortCourses(
    await prisma.course.findMany({
      where: { published: true },
      include: {
        modules: {
          orderBy: { order: 'asc' },
          include: { lessons: { orderBy: { order: 'asc' }, select: { id: true, slug: true, contentPath: true } } },
        },
      },
    }),
  );

  const finished = new Set(
    session
      ? (await prisma.userProgress.findMany({ where: { userId: session.user.id, completed: true }, select: { lessonId: true } })).map((p) => p.lessonId)
      : [],
  );
  const allLessons = courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
  const steps = await stepCounts(allLessons.map((l) => l.contentPath));
  const tracks = TRACKS.map((t) => ({ ...t, courses: courses.filter((c) => courseLook(c.slug).track === t.id) })).filter((t) => t.courses.length);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-neutral-950 pb-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="pb-14 pt-16">
          <h1 className="font-display text-[clamp(44px,8vw,112px)] font-bold uppercase leading-[0.9] tracking-[-0.02em] text-white">
            Courses
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-neutral-300">
            {courses.length} courses and {allLessons.length} lessons in {tracks.length} tracks, each listed in the order we
            suggest taking them. Every lesson opens your own Linux container, and every step is checked inside it.
          </p>
        </header>

        <div className="space-y-16">
        {tracks.map((track) => (
        <section key={track.id} aria-labelledby={`track-${track.id}`}>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id={`track-${track.id}`} className="text-2xl font-semibold text-white">{track.title}</h2>
            <p className="text-[15px] text-neutral-400">{track.blurb}</p>
          </div>
        <ol className="space-y-3">
          {track.courses.map((course) => {
            const lessons = course.modules.flatMap((m) => m.lessons);
            const done = lessons.filter((l) => finished.has(l.id)).length;
            const next = lessons.find((l) => !finished.has(l.id)) ?? lessons[0];
            const checked = lessons.reduce((n, l) => n + (steps.get(l.contentPath) ?? 0), 0);
            return (
              <li key={course.id} className="grid bg-neutral-900 transition-colors hover:bg-neutral-800 sm:grid-cols-[180px_1fr] lg:grid-cols-[200px_1fr_auto]">
                <CourseMark slug={course.slug} className="h-28 sm:h-auto" />
                <div className="min-w-0 p-6">
                  <h3 className="text-xl font-semibold text-white">
                    <Link href={`/courses/${course.slug}`} className="underline-offset-4 hover:underline">
                      {course.title}
                    </Link>
                  </h3>
                  <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-neutral-300">{course.description}</p>
                  <p className="mt-4 text-sm text-neutral-400">
                    {course.modules.length} modules · {lessons.length} lessons · {checked} checked steps
                    <span className="hidden md:inline"> · {courseLook(course.slug).lab}</span>
                  </p>
                  {session && (
                    <div className="mt-4 flex max-w-md items-center gap-3" aria-label={`${done} of ${lessons.length} lessons completed`}>
                      <div className="h-1.5 flex-1 bg-neutral-700">
                        <div className="h-full bg-brand-400" style={{ width: `${(done / Math.max(lessons.length, 1)) * 100}%` }} />
                      </div>
                      <span className="text-sm tabular-nums text-neutral-300">{done}/{lessons.length}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-4 px-6 pb-6 sm:col-start-2 lg:col-start-auto lg:flex-col lg:items-stretch lg:justify-center lg:py-6">
                  <Link
                    href={next ? `/courses/${course.slug}/lessons/${next.slug}` : `/courses/${course.slug}`}
                    className="bg-brand-600 px-5 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-brand-500"
                  >
                    {lessons.length > 0 && done === lessons.length ? 'Review' : done > 0 ? 'Continue' : 'Start'}
                  </Link>
                  <Link href={`/courses/${course.slug}`} className="text-center text-sm text-neutral-300 underline-offset-4 hover:text-white hover:underline">
                    See all lessons
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
        </section>
        ))}
        </div>
      </div>
    </div>
  );
}
