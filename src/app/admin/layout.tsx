import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AdminMobileNav, AdminSidebar } from '@/components/AdminSidebar';
import Link from 'next/link';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== 'ADMIN') {
    redirect('/login');
  }

  return (
    <div className="flex min-h-svh bg-neutral-50 dark:bg-neutral-950">
      <AdminSidebar />

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/80 px-8 dark:border-neutral-800 dark:bg-neutral-900/80">
          <h2 className="text-sm font-semibold text-neutral-500 ">Control Panel</h2>
          <Link href="/" className="text-sm text-neutral-400 underline-offset-4 hover:text-white hover:underline">Back to the site</Link>
        </header>
        <AdminMobileNav />
        <div className="p-4 sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
