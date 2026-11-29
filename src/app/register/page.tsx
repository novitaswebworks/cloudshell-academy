'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', website: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  // The homepage's "Create your lab" step passes ?name= and ?next= (a same-site lesson path)
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('name');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    if (name) setFormData((f) => ({ ...f, name: name.slice(0, 60) }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok) {
        // Sign straight in instead of making a new student type their password twice
        const login = await signIn('credentials', { redirect: false, email: formData.email, password: formData.password });
        const next = new URLSearchParams(window.location.search).get('next');
        const safeNext = next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
        router.push(login?.error ? '/login' : safeNext);
        router.refresh();
      } else {
        setError(data.error);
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
        <h1 className="mb-2 text-2xl font-bold text-neutral-900 dark:text-white">Create an account</h1>
        <p className="mb-8 text-sm text-neutral-500 dark:text-neutral-400">Join the CloudShell Academy and start learning.</p>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-600 dark:bg-red-900/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300">Full Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-lg border border-neutral-200 px-4 py-2 focus:border-brand-500 focus:outline-none dark:border-neutral-800 dark:bg-neutral-950"
              placeholder="John Doe"
            />
          </div>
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
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              aria-describedby="password-hint"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full rounded-lg border border-neutral-200 px-4 py-2 focus:border-brand-500 focus:outline-none dark:border-neutral-800 dark:bg-neutral-950"
              placeholder="••••••••"
            />
            <p id="password-hint" className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">At least 8 characters, with a number or symbol.</p>
          </div>
          {/* Left empty by people (it is hidden); bots fill it in */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input type="text" tabIndex={-1} autoComplete="off" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} /></label>
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-brand-600 py-3 font-bold text-white transition-all hover:bg-brand-700 disabled:opacity-50"
          >
            {isLoading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
