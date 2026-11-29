'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserMenu } from '@/components/UserMenu';
import { LogoMark } from '@/components/Logo';

// The homepage draws its own navigation as part of its poster layout
export function SiteHeader() {
  const pathname = usePathname();
  if (pathname === '/' || pathname.startsWith('/admin')) return null;

  return (
    // A plain bar like the homepage's: wordmark, three links, the account action
    <header className="sticky top-0 z-50 w-full bg-neutral-950 border-b border-neutral-800">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 lg:px-8 text-[15px]">
        <Link href="/" className="flex items-center gap-2.5 font-medium text-white">
          <LogoMark className="h-7 w-7" />
          Rootcamp
        </Link>
        <nav className="order-last flex w-full gap-6 pb-3 text-neutral-300 md:order-none md:w-auto md:gap-7 md:pb-0" aria-label="Main">
          {[
            { href: '/courses', label: 'Courses' },
            { href: '/dashboard', label: 'My learning' },
            { href: '/community', label: 'Community' },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`hover:text-white hover:underline underline-offset-4 ${pathname.startsWith(l.href) ? 'text-white' : ''}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <UserMenu />
      </div>
    </header>
  );
}
