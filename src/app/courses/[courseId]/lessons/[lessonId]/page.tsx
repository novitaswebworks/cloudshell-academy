import { LessonClient } from '@/components/LessonClient';
import { prisma } from '@/lib/prisma';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import fs from 'fs/promises';
import path from 'path';
import matter from 'gray-matter';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { MDXContent } from '@/components/mdx/MDXContent';

export const dynamic = 'force-dynamic';

interface LessonPageProps {
  params: Promise<{
    courseId: string;
    lessonId: string;
  }>;
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { courseId, lessonId } = await params;
  const session = await getServerSession(authOptions);
  // Every lesson starts a personal lab container, which needs an account
  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/courses/${courseId}/lessons/${lessonId}`)}`);
  }

  const lesson = await prisma.lesson.findUnique({
    where: { slug: lessonId },
    include: {
      module: {
        include: {
          lessons: {
            orderBy: { order: 'asc' }
          }
        }
      }
    }
  });

  if (!lesson) {
    return notFound();
  }

  const moduleFinished = new Set(
    (await prisma.userProgress.findMany({
      where: { userId: session.user.id, completed: true, lessonId: { in: lesson.module.lessons.map((l) => l.id) } },
      select: { lessonId: true },
    })).map((p) => p.lessonId),
  );

  const progress = await prisma.userProgress.findUnique({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId: lesson.id,
      }
    }
  });

  const contentPath = path.join(process.cwd(), 'src/content/courses', lesson.contentPath);
  
  let source: string;
  try {
    source = await fs.readFile(contentPath, 'utf8');
  } catch (e) {
    console.error('Failed to read MDX file:', contentPath);
    return notFound();
  }

  const { data: frontmatter, content } = matter(source);

  // Get all lessons of the course in order to determine next/prev
  const courseWithLessons = await prisma.course.findFirst({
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

  const flatLessons = courseWithLessons?.modules.flatMap(m => m.lessons) || [];
  const currentIndex = flatLessons.findIndex(l => l.slug === lessonId);
  const prevLesson = currentIndex > 0 ? flatLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < flatLessons.length - 1 ? flatLessons[currentIndex + 1] : null;

  return (
    <div className="flex bg-white dark:bg-neutral-950 lg:h-[calc(100vh-64px)] lg:overflow-hidden">
      {/* Sidebar - Lesson Navigation */}
      <aside className="hidden w-64 flex-col border-r border-neutral-200 dark:border-neutral-800 lg:flex">
        <div className="border-b border-neutral-800 p-4">
          <Link href={`/courses/${courseId}`} className="text-sm text-neutral-400 underline-offset-4 hover:text-white hover:underline">
            ← {courseWithLessons?.title ?? 'Course'}
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto p-4" aria-label="Lessons in this module">
          <h4 className="mb-3 text-sm font-medium text-neutral-300">{lesson.module.title}</h4>
          <ol className="space-y-1">
            {lesson.module.lessons.map((l) => {
              const current = l.slug === lessonId;
              const isDone = moduleFinished.has(l.id);
              return (
                <li key={l.id}>
                  <Link
                    href={`/courses/${courseId}/lessons/${l.slug}`}
                    aria-current={current ? 'page' : undefined}
                    className={`flex items-start gap-3 rounded-md p-2 text-sm transition-colors ${current ? 'bg-neutral-800 text-white' : 'text-neutral-300 hover:bg-neutral-900 hover:text-white'}`}
                  >
                    <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] ${isDone ? 'bg-brand-600 text-white' : current ? 'bg-white text-neutral-950' : 'bg-neutral-700 text-neutral-300'}`}>
                      {isDone ? <Check size={12} strokeWidth={3} aria-label="Completed" /> : l.order}
                    </span>
                    {l.title}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <LessonClient
          steps={frontmatter.steps || []}
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          courseTitle={courseWithLessons?.title || ''}
          moduleTitle={lesson.module.title}
          initialCompleted={progress?.completed ?? false}
          initialCompletedSteps={progress?.completedSteps ?? []}
          prevLesson={prevLesson ? { href: `/courses/${courseId}/lessons/${prevLesson.slug}`, title: prevLesson.title } : null}
          nextLesson={nextLesson ? { href: `/courses/${courseId}/lessons/${nextLesson.slug}`, title: nextLesson.title } : null}
        >
          <MDXContent source={content} />
        </LessonClient>
      </main>
    </div>
  );
}
