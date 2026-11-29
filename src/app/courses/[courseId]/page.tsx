import { prisma } from '@/lib/prisma';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { CourseMark } from '@/components/CourseMark';
import { courseLook, stepCounts } from '@/lib/courseCatalog';

export const dynamic = 'force-dynamic';

interface CoursePageProps {
  params: Promise<{
    courseId: string;
  }>;
}

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { courseId } = await params;

  const course = await prisma.course.findUnique({
    where: { slug: courseId },
    select: { title: true, description: true }
  });

  if (!course) {
    return {
      title: "Course Not Found",
    };
  }

  return {
    title: course.title,
    description: course.description,
  };
}

export default async function CourseLandingPage({ params }: CoursePageProps) {
  const { courseId } = await params;

  const course = await prisma.course.findUnique({
    where: { slug: courseId },
    include: {
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' }
          }
        }
      }
    }
  });

  if (!course) {
    return notFound();
  }

  const session = await getServerSession(authOptions);
  const lessons = course.modules.flatMap((m) => m.lessons);
  const finished = new Set(
    session
      ? (await prisma.userProgress.findMany({
          where: { userId: session.user.id, completed: true, lessonId: { in: lessons.map((l) => l.id) } },
          select: { lessonId: true },
        })).map((p) => p.lessonId)
      : [],
  );
  const steps = await stepCounts(lessons.map((l) => l.contentPath));
  const checked = lessons.reduce((n, l) => n + (steps.get(l.contentPath) ?? 0), 0);
  const done = lessons.filter((l) => finished.has(l.id)).length;
  const next = lessons.find((l) => !finished.has(l.id));
  const look = courseLook(course.slug);

  const action = !lessons.length
    ? null
    : next
      ? { href: `/courses/${courseId}/lessons/${next.slug}`, label: done ? 'Continue' : 'Start the first lesson', sub: done ? `Next: ${next.title}` : next.title }
      : { href: `/courses/${courseId}/lessons/${lessons[0].slug}`, label: 'Review from the start', sub: 'You have finished every lesson' };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-neutral-950 pb-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <nav className="pt-8 text-sm text-neutral-400" aria-label="Breadcrumb">
          <Link href="/courses" className="underline-offset-4 hover:text-white hover:underline">Courses</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-neutral-300">{look.short}</span>
        </nav>

        <header className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            <h1 className="text-[clamp(32px,4.5vw,56px)] font-semibold leading-[1.05] tracking-tight text-white">{course.title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-neutral-300">{course.description}</p>
            <dl className="mt-8 grid max-w-2xl grid-cols-3 gap-6">
              {[
                ['Modules', course.modules.length],
                ['Lessons', lessons.length],
                ['Checked steps', checked],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-neutral-400">{label}</dt>
                  <dd className="mt-1 text-3xl font-semibold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="self-start bg-neutral-900">
            <CourseMark slug={course.slug} className="h-36" />
            <div className="p-6">
              <p className="text-sm text-neutral-400">Your lab</p>
              <p className="mt-1 text-[15px] text-neutral-200">{look.lab}</p>
              {session && (
                <div className="mt-5">
                  <div className="flex justify-between text-sm text-neutral-300">
                    <span>Your progress</span>
                    <span className="tabular-nums">{done} of {lessons.length}</span>
                  </div>
                  <div className="mt-2 h-1.5 bg-neutral-700">
                    <div className="h-full bg-brand-400" style={{ width: `${(done / Math.max(lessons.length, 1)) * 100}%` }} />
                  </div>
                </div>
              )}
              {action && (
                <>
                  <Link href={action.href} className="mt-6 block bg-brand-600 px-5 py-3.5 text-center font-medium text-white transition-colors hover:bg-brand-500">
                    {action.label}
                  </Link>
                  <p className="mt-3 text-sm text-neutral-400">{action.sub}</p>
                </>
              )}
              {!session && <p className="mt-4 text-sm text-neutral-400">Free. You will be asked to create an account so your lab and progress can be saved.</p>}
            </div>
          </aside>
        </header>

        <section className="mt-20" aria-labelledby="lessons-title">
          <h2 id="lessons-title" className="text-2xl font-semibold text-white">Lessons</h2>
          <div className="mt-6 space-y-8">
            {course.modules.map((module) => (
              <div key={module.id}>
                <h3 className="text-[15px] font-medium text-neutral-400">{module.title}</h3>
                <ol className="mt-3 space-y-1.5">
                  {module.lessons.map((lesson) => {
                    const isDone = finished.has(lesson.id);
                    const isNext = next?.id === lesson.id;
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={`/courses/${courseId}/lessons/${lesson.slug}`}
                          className={`flex items-center gap-4 px-4 py-3.5 transition-colors ${isNext && session ? 'bg-neutral-800' : 'bg-neutral-900 hover:bg-neutral-800'}`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] ${isDone ? 'bg-brand-600 text-white' : 'bg-neutral-700 text-neutral-300'}`}
                            aria-label={isDone ? 'Completed' : undefined}
                          >
                            {isDone ? <Check size={14} strokeWidth={3} /> : lesson.order}
                          </span>
                          <span className="flex-1 text-[15px] text-white">{lesson.title}</span>
                          {isNext && session && <span className="text-sm text-brand-300">Up next</span>}
                          <span className="text-sm tabular-nums text-neutral-400">{steps.get(lesson.contentPath) ?? 0} {steps.get(lesson.contentPath) === 1 ? 'step' : 'steps'}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
