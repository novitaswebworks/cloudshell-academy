import Link from 'next/link';
import { courseStats, overviewStats, timeAgo } from '@/lib/adminStats';
import { courseLook, TRACKS } from '@/lib/courseCatalog';
import { SyncButton } from '@/components/admin/SyncButton';

export const dynamic = 'force-dynamic';

const PANEL = 'rounded-lg border border-neutral-800 bg-neutral-900';
const fmtDay = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function Figure({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-sm text-neutral-400">{label}</dt>
      <dd className="mt-1 text-[28px] font-semibold tabular-nums leading-tight text-white">{value}</dd>
      {note && <dd className="mt-0.5 text-[13px] text-neutral-500">{note}</dd>}
    </div>
  );
}

export default async function AdminOverviewPage() {
  const [stats, courses] = await Promise.all([overviewStats(), courseStats()]);
  const cloud = process.env.LAB_BACKEND === 'cloud';
  const maxSignups = Math.max(1, ...stats.signupDays.map((d) => d.count));
  const signups30 = stats.signupDays.reduce((n, d) => n + d.count, 0);
  const maxStarted = Math.max(1, ...courses.map((c) => c.started));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Overview</h1>
          <p className="mt-1 text-sm text-neutral-400">Students, progress and labs, from the live database.</p>
        </div>
        <SyncButton />
      </div>

      {/* The figures, as type: one row on desktop, two columns on a phone */}
      <dl className={`${PANEL} grid grid-cols-2 divide-neutral-800 lg:grid-cols-4 lg:divide-x [&>div:nth-child(n+3)]:border-t [&>div:nth-child(n+3)]:border-neutral-800 lg:[&>div:nth-child(n+3)]:border-t-0`}>
        <Figure label="Students" value={stats.students} note={stats.newStudents ? `${stats.newStudents} joined this week` : 'none joined this week'} />
        <Figure label="Active this week" value={stats.activeWeek} note="worked on at least one lesson" />
        <Figure label="Lessons completed" value={stats.completed} note={`${stats.completedWeek} this week`} />
        {cloud ? (
          <Figure label="Labs open now" value={stats.labsRecent} note={`${stats.labsStored} stored of Docker's 50`} />
        ) : (
          <Figure label="Labs" value="Local Docker" note="cloud labs are off" />
        )}
      </dl>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Rootcamp's own element: every course in its track, how many started it and how many finished it */}
        <section className={PANEL} aria-labelledby="courses-title">
          <div className="flex items-baseline justify-between border-b border-neutral-800 px-5 py-3.5">
            <h2 id="courses-title" className="font-semibold text-white">Courses</h2>
            <p className="flex items-center gap-4 text-[13px] text-neutral-400">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-neutral-600" />started</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-500" />finished</span>
            </p>
          </div>
          <div className="px-5 py-3">
            {TRACKS.map((track) => {
              const rows = courses.filter((c) => courseLook(c.slug).track === track.id);
              if (!rows.length) return null;
              return (
                <div key={track.id} className="py-2">
                  <h3 className="mb-1.5 text-[13px] font-medium text-neutral-500">{track.title}</h3>
                  <ul className="space-y-1">
                    {rows.map((c) => (
                      <li key={c.slug} className="grid grid-cols-[88px_1fr_64px] items-center gap-3 text-sm sm:grid-cols-[110px_1fr_88px]">
                        <span className="truncate text-neutral-200" title={c.title}>{courseLook(c.slug).short}</span>
                        <span className="relative h-5 rounded-sm bg-neutral-800/60" aria-hidden="true">
                          <span className="absolute inset-y-0 left-0 rounded-sm bg-neutral-600" style={{ width: `${(c.started / maxStarted) * 100}%` }} />
                          <span className="absolute inset-y-0 left-0 rounded-sm bg-brand-500" style={{ width: `${(c.finished / maxStarted) * 100}%` }} />
                        </span>
                        <span className="text-right tabular-nums text-neutral-300">
                          {c.started} <span className="text-neutral-500">/</span> {c.finished}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {courses.length === 0 && <p className="py-6 text-sm text-neutral-400">No courses in the database yet. Press “Sync lessons”.</p>}
          </div>
          <Link href="/admin/courses" className="block border-t border-neutral-800 px-5 py-3 text-sm text-neutral-400 hover:text-white">
            All course figures →
          </Link>
        </section>

        <section className={PANEL} aria-labelledby="signups-title">
          <div className="flex items-baseline justify-between border-b border-neutral-800 px-5 py-3.5">
            <h2 id="signups-title" className="font-semibold text-white">Sign-ups, last 30 days</h2>
            <span className="text-sm tabular-nums text-neutral-400">{signups30} total</span>
          </div>
          <div className="px-5 pb-4 pt-5">
            <div className="flex h-36 items-end gap-[3px]" role="img" aria-label={`${signups30} sign-ups in the last 30 days`}>
              {stats.signupDays.map((d, i) => (
                <span
                  key={i}
                  title={`${fmtDay(d.date)}: ${d.count}`}
                  className={`flex-1 rounded-t-sm ${i === 29 ? 'bg-brand-400' : 'bg-brand-600'} ${d.count === 0 ? 'opacity-25' : ''}`}
                  style={{ height: d.count ? `${Math.max(6, (d.count / maxSignups) * 100)}%` : '2px' }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[12px] text-neutral-500">
              <span>{fmtDay(stats.signupDays[0].date)}</span>
              <span>today</span>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={PANEL} aria-labelledby="done-title">
          <h2 id="done-title" className="border-b border-neutral-800 px-5 py-3.5 font-semibold text-white">Recently completed</h2>
          {stats.recentDone.length ? (
            <ul className="divide-y divide-neutral-800">
              {stats.recentDone.map((p, i) => (
                <li key={i} className="flex items-baseline justify-between gap-4 px-5 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="text-white">{p.user.name || p.user.email}</span>
                    <span className="text-neutral-400"> finished </span>
                    <span className="text-neutral-200">{p.lesson.title}</span>
                    <span className="block truncate text-[13px] text-neutral-500">{p.lesson.module.course.title}</span>
                  </span>
                  <span className="shrink-0 text-[13px] text-neutral-500">{timeAgo(p.updatedAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-neutral-400">No lesson completed yet. They will show here as students finish them.</p>
          )}
        </section>

        <section className={PANEL} aria-labelledby="new-title">
          <div className="flex items-baseline justify-between border-b border-neutral-800 px-5 py-3.5">
            <h2 id="new-title" className="font-semibold text-white">Newest accounts</h2>
            <Link href="/admin/users" className="text-sm text-neutral-400 hover:text-white">All students →</Link>
          </div>
          <ul className="divide-y divide-neutral-800">
            {stats.newest.map((u) => (
              <li key={u.email} className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate text-white">{u.name || '—'}{u.role === 'ADMIN' && <span className="ml-2 text-[12px] text-neutral-500">admin</span>}</span>
                  <span className="block truncate text-[13px] text-neutral-500">{u.email}</span>
                </span>
                <span className="shrink-0 text-[13px] text-neutral-500">{timeAgo(u.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
