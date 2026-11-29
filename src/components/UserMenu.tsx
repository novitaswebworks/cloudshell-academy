'use client';

import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { User, LogOut, LayoutDashboard, Settings, Shield } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

// The site is always dark, so the menu is styled dark directly rather than through `dark:` variants:
// a page where the dark class was missing used to show a white menu with white, invisible items.
const ITEM_BASE = 'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors hover:bg-neutral-800 focus-visible:bg-neutral-800 focus-visible:outline-none';
const ITEM = `${ITEM_BASE} text-neutral-200 hover:text-white`;

export function UserMenu() {
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  if (!session) {
    return (
      <div className="flex items-center gap-5 text-[15px]">
        <Link href="/login" className="text-neutral-300 underline-offset-4 hover:text-white hover:underline">
          Log in
        </Link>
        <Link href="/register" className="bg-brand-600 px-4 py-2 font-medium text-white transition-colors hover:bg-brand-500">
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-800 text-neutral-300 transition-colors hover:bg-neutral-700 hover:text-white"
      >
        <User size={20} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-lg border border-neutral-800 bg-neutral-900 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        >
          <div className="mb-1 border-b border-neutral-800 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-white">{session.user?.name}</p>
            <p className="truncate text-[13px] text-neutral-400">{session.user?.email}</p>
          </div>

          <Link href="/dashboard" role="menuitem" className={ITEM} onClick={() => setIsOpen(false)}>
            <LayoutDashboard size={16} aria-hidden="true" />
            My learning
          </Link>
          <Link href="/settings" role="menuitem" className={ITEM} onClick={() => setIsOpen(false)}>
            <Settings size={16} aria-hidden="true" />
            Profile settings
          </Link>
          {session.user.role === 'ADMIN' && (
            <Link href="/admin" role="menuitem" className={ITEM} onClick={() => setIsOpen(false)}>
              <Shield size={16} aria-hidden="true" />
              Admin portal
            </Link>
          )}

          <div className="my-1 border-t border-neutral-800" />
          <button role="menuitem" onClick={() => signOut()} className={`${ITEM_BASE} w-full text-red-300 hover:text-red-200`}>
            <LogOut size={16} aria-hidden="true" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
