import Link from 'next/link';
import { courseStats } from '@/lib/adminStats';
import { courseLook, TRACKS } from '@/lib/courseCatalog';
import { SyncButton } from '@/components/admin/SyncButton';

export const dynamic = 'force-dynamic';

const TH = 'px-4 py-2.5 text-[13px] font-medium text-neutral-400';
const NUM = 'px-4 py-3 text-right tabular-nums';

export default async function AdminCoursesPage() {
  const courses = await courseStats();
  const trackTitle = (slug: string) => TRACKS.find((t) => t.id === courseLook(slug).track)?.title ?? '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Courses</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Lessons live in <code className="text-neutral-300">src/content/courses</code>. After changing them, sync to update the database.
          </p>
        </div>
        <SyncButton />
      </div>

      <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead className="border-b border-neutral-800">
            <tr>
              <th className={TH}>Course</th>
              <th className={TH}>Track</th>
              <th className={`${TH} text-right`}>Modules</th>
              <th className={`${TH} text-right`}>Lessons</th>
              <th className={`${TH} text-right`}>Started</th>
              <th className={`${TH} text-right`}>Finished</th>
              <th className={`${TH} text-right`}>Lessons done</th>
              <th className={TH}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {courses.map((c) => {
              const rate = c.started ? Math.round((c.finished / c.started) * 100) : null;
              return (
                <tr key={c.slug} className="hover:bg-neutral-800/40">
                  <td className="px-4 py-3">
                    <Link href={`/courses/${c.slug}`} className="font-medium text-white hover:underline">{c.title}</Link>
                    <span className="block text-[13px] text-neutral-500">{c.slug}</span>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{trackTitle(c.slug)}</td>
                  <td className={`${NUM} text-neutral-300`}>{c.modules}</td>
                  <td className={`${NUM} text-neutral-300`}>{c.lessons}</td>
                  <td className={`${NUM} text-white`}>{c.started}</td>
                  <td className={`${NUM} text-white`}>
                    {c.finished}
                    {rate !== null && <span className="ml-1.5 text-[13px] text-neutral-500">{rate}%</span>}
                  </td>
                  <td className={`${NUM} text-neutral-300`}>{c.completions}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-neutral-300">
                      <span className={`h-2 w-2 rounded-full ${c.published ? 'bg-brand-400' : 'bg-amber-400'}`} />
                      {c.published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                </tr>
              );
            })}
            {courses.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-neutral-400">No courses in the database yet. Press “Sync lessons”.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-neutral-500">Started: students with progress in the course. Finished: completed every lesson.</p>
    </div>
  );
}
