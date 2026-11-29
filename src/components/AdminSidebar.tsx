'use client';

import { LayoutDashboard, BookOpen, Settings, LogOut, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/admin/courses', icon: BookOpen, label: 'Courses' },
  { href: '/admin/users', icon: Users, label: 'Operatives' },
  { href: '/admin/settings', icon: Settings, label: 'Settings' },
];

// Below the lg breakpoint the fixed sidebar would cover the page, so phones get this row of links instead
export function AdminMobileNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-neutral-800 bg-neutral-900 px-4 py-2 lg:hidden" aria-label="Admin">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${pathname === item.href ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 border-r border-neutral-800 bg-neutral-900 lg:block">
      <div className="flex h-16 items-center border-b border-neutral-800 px-6">
        <Link href="/admin" className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg">
            <img src="/icon.png" alt="CloudShell Academy Logo" className="h-full w-full scale-[1.05] object-cover" />
          </div>
          <span className="text-lg font-bold text-white">Admin Portal</span>
        </Link>
      </div>
      <nav className="flex flex-col gap-1 p-4">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg p-3 text-sm font-semibold transition-colors ${
                isActive ? 'bg-brand-900/20 text-brand-400' : 'text-neutral-400 hover:bg-neutral-800/50'
              }`}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          );
        })}
        <div className="mt-auto border-t border-neutral-800 pt-4">
          <Link href="/" className="flex items-center gap-3 rounded-lg p-3 text-sm font-medium text-red-400 hover:bg-red-900/10">
            <LogOut size={18} />
            Exit Admin
          </Link>
        </div>
      </nav>
    </aside>
  );
}
