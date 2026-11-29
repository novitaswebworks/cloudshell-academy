import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export default async function AdminSettingsPage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">Settings</h1>
        <p className="text-neutral-500">Configure your academy platform settings.</p>
      </div>

      <div className="grid gap-6">
        <div className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-xl font-bold mb-4">Account Information</h2>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-neutral-500">Admin Email</label>
              <p className="font-semibold">{session?.user?.email}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-neutral-500">Role</label>
              <p className="font-semibold">{(session?.user as { role?: string })?.role || 'N/A'}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="text-xl font-bold mb-4">Platform Config</h2>
          <p className="text-sm text-neutral-500 italic">Configuration options for labs and AI tutor will appear here in future updates.</p>
        </div>
      </div>
    </div>
  );
}
