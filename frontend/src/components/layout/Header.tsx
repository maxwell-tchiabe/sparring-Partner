'use client';

import {
  BarChart2,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  X,
} from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

const links = [
  { label: 'Live chat', path: '/chat', icon: MessageSquare },
  { label: 'Dashboard', path: '/dashboard', icon: BarChart2 },
  { label: 'Voice', path: '/voice', icon: Mic },
];

export function Header() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleProtectedAction = (path: string) => {
    router.push(user ? path : '/login');
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="EvoChat home">
          <img src="/evochat_logo.png" alt="" className="h-9 w-9 object-contain" />
          <span className="text-xl font-extrabold tracking-tight text-slate-950">
            EvoChat
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {links.map(({ label, path, icon: Icon }) => (
            <button
              key={path}
              type="button"
              onClick={() => handleProtectedAction(path)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
            >
              <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-800"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-cyan-700 to-indigo-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-cyan-800 hover:to-indigo-800"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Get started
            </Link>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 md:hidden"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label={mobileMenuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden" aria-label="Mobile navigation">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map(({ label, path, icon: Icon }) => (
              <button
                key={path}
                type="button"
                onClick={() => handleProtectedAction(path)}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Icon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                {label}
              </button>
            ))}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOut();
                }}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Sign out
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-700 to-indigo-700 px-4 py-3 text-sm font-bold text-white"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Get started
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
