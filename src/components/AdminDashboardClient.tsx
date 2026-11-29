'use client';

import { useState } from 'react';
import { RefreshCcw, CheckCircle, AlertCircle, Book, Users, Star } from 'lucide-react';
import Link from 'next/link';

type RecentCourse = { id: string; title: string; slug: string; published: boolean };

export default function AdminDashboardClient({ coursesCount, studentsCount, lessonsCompleted, recentCourses }: {
  coursesCount: number;
  studentsCount: number;
  lessonsCompleted: number;
  recentCourses: RecentCourse[];
}) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ success: boolean; message: string } | null>(null);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncStatus(null);
    try {
      const res = await fetch('/api/admin/sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSyncStatus({ success: true, message: `Successfully synced ${data.results.length} courses.` });
      } else {
        setSyncStatus({ success: false, message: data.error || 'Failed to sync content.' });
      }
    } catch (e) {
      setSyncStatus({ success: false, message: 'Network error during sync.' });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">Overview</h1>
        <p className="text-neutral-500">Monitor your academy’s performance and manage content.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        <Link href="/admin/courses" className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900 hover:border-brand-500 transition-colors block">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-100 text-brand-600 dark:bg-brand-900/30">
              <Book size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-500">Total Courses</p>
              <h3 className="text-2xl font-bold">{coursesCount}</h3>
            </div>
          </div>
        </Link>
        <Link href="/admin/users" className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900 hover:border-emerald-500 transition-colors block">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30">
              <Users size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-500">Total Students</p>
              <h3 className="text-2xl font-bold">{studentsCount}</h3>
            </div>
          </div>
        </Link>
        <div className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-900/30">
              <Star size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-500">Lessons completed</p>
              <h3 className="text-2xl font-bold">{lessonsCompleted}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Sync Control Section */}
      <div className="rounded-lg border border-neutral-200 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold">Content Synchronization</h2>
            <p className="mt-1 text-neutral-500 max-w-lg text-sm">
              Push your latest MDX files to the repository and click sync to update the academy. 
            </p>
          </div>
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className={`flex items-center gap-2 rounded-lg px-6 py-3 font-bold text-white transition-all active:scale-95 ${
              isSyncing ? 'bg-neutral-400 cursor-not-allowed' : 'bg-brand-600 hover:bg-brand-700 '
            }`}
          >
            <RefreshCcw size={20} className={isSyncing ? 'animate-spin' : ''} />
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </button>
        </div>

        {syncStatus && (
          <div className={`mt-6 flex items-center gap-3 rounded-lg border p-4 ${
            syncStatus.success 
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/30 dark:bg-emerald-900/10 dark:text-emerald-400' 
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/30 dark:bg-red-900/10 dark:text-red-400'
          }`}>
            {syncStatus.success ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <span className="text-sm font-medium">{syncStatus.message}</span>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="rounded-lg border border-neutral-200 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900">
        <h2 className="mb-6 text-xl font-bold">Recent Courses</h2>
        <div className="space-y-4">
          {recentCourses.map((course) => (
            <div key={course.id} className="flex items-center justify-between border-b border-neutral-100 pb-4 dark:border-neutral-800">
              <div>
                <p className="font-bold">{course.title}</p>
                <p className="text-xs text-neutral-500">Slug: {course.slug}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                course.published 
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' 
                  : 'bg-amber-100 text-amber-600 dark:bg-amber-900/30'
              }`}>
                {course.published ? 'Published' : 'Draft'}
              </span>
            </div>
          ))}
          {recentCourses.length === 0 && <p className="text-neutral-500 italic text-sm">No courses found. Click sync to import.</p>}
        </div>
      </div>
    </div>
  );
}
