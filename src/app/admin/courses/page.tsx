import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function AdminCoursesPage() {
  const courses = await prisma.course.findMany({
    include: {
      _count: {
        select: { modules: true }
      }
    },
    orderBy: { title: 'asc' }
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">Courses</h1>
          <p className="text-neutral-500">Manage your academy&apos;s curriculum and content.</p>
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-neutral-50 dark:bg-neutral-800/50">
              <th className="p-4 font-bold text-sm text-neutral-600 dark:text-neutral-300">Course Title</th>
              <th className="p-4 font-bold text-sm text-neutral-600 dark:text-neutral-300">Slug</th>
              <th className="p-4 font-bold text-sm text-neutral-600 dark:text-neutral-300">Modules</th>
              <th className="p-4 font-bold text-sm text-neutral-600 dark:text-neutral-300">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {courses.map((course) => (
              <tr key={course.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors">
                <td className="p-4">
                  <span className="font-semibold text-neutral-900 dark:text-white">{course.title}</span>
                </td>
                <td className="p-4 text-sm text-neutral-500">{course.slug}</td>
                <td className="p-4 text-sm text-neutral-500">{course._count.modules}</td>
                <td className="p-4">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    course.published 
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' 
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                  }`}>
                    {course.published ? 'Published' : 'Draft'}
                  </span>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-neutral-500 italic">
                  No courses found. Use the sync tool on the dashboard to import content.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
