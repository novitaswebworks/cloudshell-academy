import { prisma } from './prisma';
import { sortCourses } from './courseCatalog';

// Numbers for the admin screens, all read from the database (nothing estimated or invented).
// shortcut: progress rows are aggregated in memory; fine up to tens of thousands of rows, then move to SQL GROUP BY.

const DAY = 86_400_000;
// A lab's row is touched when it starts; one touched recently is probably still running
const LAB_RECENT_MS = Number(process.env.LAB_IDLE_MINUTES ?? 20) * 60_000;

export type CourseRow = {
  slug: string;
  title: string;
  published: boolean;
  modules: number;
  lessons: number;
  started: number; // students with any progress in the course
  finished: number; // students who completed every lesson
  completions: number; // lessons completed, all students
};

export async function courseStats(): Promise<CourseRow[]> {
  const [courses, progress] = await Promise.all([
    prisma.course.findMany({ include: { modules: { include: { lessons: { select: { id: true } } } } } }),
    prisma.userProgress.findMany({ select: { userId: true, lessonId: true, completed: true } }),
  ]);
  const courseOfLesson = new Map<string, string>();
  for (const c of courses) for (const m of c.modules) for (const l of m.lessons) courseOfLesson.set(l.id, c.id);

  const started = new Map<string, Set<string>>();
  const doneByUser = new Map<string, Map<string, number>>();
  const completions = new Map<string, number>();
  for (const p of progress) {
    const courseId = courseOfLesson.get(p.lessonId);
    if (!courseId) continue;
    if (!started.has(courseId)) started.set(courseId, new Set());
    started.get(courseId)!.add(p.userId);
    if (p.completed) {
      completions.set(courseId, (completions.get(courseId) ?? 0) + 1);
      const perUser = doneByUser.get(courseId) ?? new Map<string, number>();
      perUser.set(p.userId, (perUser.get(p.userId) ?? 0) + 1);
      doneByUser.set(courseId, perUser);
    }
  }

  return sortCourses(
    courses.map((c) => {
      const lessons = c.modules.reduce((n, m) => n + m.lessons.length, 0);
      const finished = [...(doneByUser.get(c.id)?.values() ?? [])].filter((n) => lessons > 0 && n >= lessons).length;
      return {
        slug: c.slug,
        title: c.title,
        published: c.published,
        modules: c.modules.length,
        lessons,
        started: started.get(c.id)?.size ?? 0,
        finished,
        completions: completions.get(c.id) ?? 0,
      };
    }),
  );
}

export async function overviewStats() {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY);
  const monthAgo = new Date(now - 29 * DAY);
  monthAgo.setHours(0, 0, 0, 0);

  const [students, newStudents, activeRows, completed, completedWeek, signups, labsStored, labsRecent, recentDone, newest] = await Promise.all([
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.user.count({ where: { role: 'STUDENT', createdAt: { gte: weekAgo } } }),
    prisma.userProgress.findMany({ where: { updatedAt: { gte: weekAgo } }, distinct: ['userId'], select: { userId: true } }),
    prisma.userProgress.count({ where: { completed: true } }),
    prisma.userProgress.count({ where: { completed: true, updatedAt: { gte: weekAgo } } }),
    prisma.user.findMany({ where: { createdAt: { gte: monthAgo } }, select: { createdAt: true } }),
    prisma.cloudLab.count(),
    prisma.cloudLab.count({ where: { updatedAt: { gte: new Date(now - LAB_RECENT_MS) } } }),
    prisma.userProgress.findMany({
      where: { completed: true },
      orderBy: { updatedAt: 'desc' },
      take: 8,
      select: { updatedAt: true, user: { select: { name: true, email: true } }, lesson: { select: { title: true, module: { select: { course: { select: { slug: true, title: true } } } } } } },
    }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { name: true, email: true, createdAt: true, role: true } }),
  ]);

  // Sign-ups per day for the last 30 days, oldest first (days with none stay as zero)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(monthAgo.getTime() + i * DAY);
    return { date: d, count: 0 };
  });
  for (const s of signups) {
    const i = Math.floor((s.createdAt.getTime() - monthAgo.getTime()) / DAY);
    if (i >= 0 && i < 30) days[i].count++;
  }

  return {
    students,
    newStudents,
    activeWeek: activeRows.length,
    completed,
    completedWeek,
    signupDays: days,
    labsStored,
    labsRecent,
    recentDone,
    newest,
  };
}

export function timeAgo(date: Date) {
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86_400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
