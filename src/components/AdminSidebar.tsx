'use client';

import { LayoutDashboard, BookOpen, Settings, Users, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { LogoMark } from '@/components/Logo';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/admin', icon: LayoutDashboard, label: 'Overview' },
  { href: '/admin/courses', icon: BookOpen, label: 'Courses' },
  { href: '/admin/users', icon: Users, label: 'Students' },
  { href: '/admin/settings', icon: Settings, label: 'Settings' },
];

const isActive = (pathname: string, href: string) => (href === '/admin' ? pathname === href : pathname.startsWith(href));

// Below the lg breakpoint the sidebar would cover the page, so phones get the mark and a row of links instead
export function AdminMobileNav() {
  const pathname = usePathname();
  return (
    <div className="border-b border-neutral-800 bg-neutral-950 lg:hidden">
      <div className="flex items-center justify-between px-4 pt-3">
        <Link href="/admin" className="flex items-center gap-2 font-semibold text-white">
          <LogoMark className="h-7 w-7" />
          Rootcamp <span className="font-normal text-neutral-500">admin</span>
        </Link>
        <Link href="/" className="text-sm text-neutral-400 hover:text-white">Back to site</Link>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 py-2" aria-label="Admin">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? 'page' : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${isActive(pathname, item.href) ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function AdminSidebar({ email }: { email?: string | null }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-60 flex-col border-r border-neutral-800 bg-neutral-950 lg:flex">
      <Link href="/admin" className="flex h-16 items-center gap-2.5 px-5 font-semibold text-white">
        <LogoMark className="h-8 w-8" title="Rootcamp" />
        Rootcamp <span className="font-normal text-neutral-500">admin</span>
      </Link>
      <nav className="flex flex-col gap-0.5 px-3 py-2" aria-label="Admin">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
              isActive(pathname, item.href) ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
            }`}
          >
            <item.icon size={17} />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto border-t border-neutral-800 p-3">
        {email && <p className="truncate px-3 pb-2 text-[13px] text-neutral-500" title={email}>{email}</p>}
        <Link href="/" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-neutral-400 hover:bg-neutral-900 hover:text-white">
          <ArrowLeft size={17} />
          Back to the site
        </Link>
      </div>
    </aside>
  );
}
