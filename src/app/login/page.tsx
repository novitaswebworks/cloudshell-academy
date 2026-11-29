'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const res = await signIn('credentials', {
        redirect: false,
        email: formData.email,
        password: formData.password,
      });

      if (res?.error) {
        // Show the wait time when sign-in is rate limited; any other failure stays generic
        setError(res.error.startsWith('Too many attempts') ? res.error : 'Invalid email or password');
      } else {
        // Only same-site paths, so a crafted link can't bounce users to another site
        const callbackUrl = new URLSearchParams(window.location.search).get('callbackUrl');
        router.push(callbackUrl?.startsWith('/') && !callbackUrl.startsWith('//') ? callbackUrl : '/dashboard');
        router.refresh();
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-neutral-50 p-4 dark:bg-neutral-950">
      <div className="w-full max-w-md rounded-lg bg-white p-8 dark:bg-neutral-900">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="flex h-12 w-12 items-center justify-center rounded-lg overflow-hidden hover:scale-105 transition-transform duration-300">
            <img src="/icon.png" alt="CloudShell Academy Logo" className="w-full h-full object-cover scale-[1.05]" />
          </Link>
        </div>
        <h1 className="mb-2 text-2xl font-bold text-neutral-900 dark:text-white">Welcome back</h1>
        <p className="mb-8 text-sm text-neutral-500 dark:text-neutral-400">Log in to your account to continue learning.</p>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-600 dark:bg-red-900/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-lg border border-neutral-200 px-4 py-2 focus:border-brand-500 focus:outline-none dark:border-neutral-800 dark:bg-neutral-950"
              placeholder="name@example.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full rounded-lg border border-neutral-200 px-4 py-2 focus:border-brand-500 focus:outline-none dark:border-neutral-800 dark:bg-neutral-950"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-brand-600 py-3 font-bold text-white transition-all hover:bg-brand-700 disabled:opacity-50"
          >
            {isLoading ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Don’t have an account?{' '}
          <Link href="/register" className="font-semibold text-brand-600 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
