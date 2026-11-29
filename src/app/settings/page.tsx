'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

type Message = { type: 'success' | 'error'; text: string } | null;

const INPUT =
  'w-full rounded-lg border border-neutral-700 bg-neutral-950 px-4 py-3 text-white outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/40';
const LABEL = 'mb-1.5 block text-sm font-medium text-neutral-300';

// One section of the page: its own form, its own result message under its button
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-neutral-800 py-8 first:border-t-0 first:pt-0">
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div>
          <h2 className="text-base font-semibold text-white">{title}</h2>
          {hint && <p className="mt-1 text-sm text-neutral-400">{hint}</p>}
        </div>
        <div className="max-w-md">{children}</div>
      </div>
    </section>
  );
}

function Result({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p role="status" className={`mt-3 flex items-center gap-2 text-sm ${message.type === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>
      {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
      {message.text}
    </p>
  );
}

function SaveButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 active:scale-[0.98] disabled:opacity-50"
    >
      {busy && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

async function send(method: string, body: unknown) {
  const res = await fetch('/api/user/settings', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

export default function SettingsPage() {
  const { data: session, update } = useSession();
  // null until the user edits it, so a background session refresh can't overwrite what they are typing
  const [nameDraft, setName] = useState<string | null>(null);
  const name = nameDraft ?? session?.user?.name ?? '';
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState<'name' | 'email' | 'password' | null>(null);
  const [messages, setMessages] = useState<Record<string, Message>>({});
  const [achievements, setAchievements] = useState<{ id: string; type: string; description: string }[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(true);

  useEffect(() => {
    fetch('/api/user/achievements')
      .then((res) => res.json())
      .then((data) => { if (data.success) setAchievements(data.achievements); })
      .catch(() => console.error('Failed to fetch achievements'))
      .finally(() => setLoadingAchievements(false));
  }, []);

  const run = async (key: 'name' | 'email' | 'password', action: () => Promise<string>) => {
    setBusy(key);
    setMessages((m) => ({ ...m, [key]: null }));
    try {
      const text = await action();
      setMessages((m) => ({ ...m, [key]: { type: 'success', text } }));
    } catch (err) {
      setMessages((m) => ({ ...m, [key]: { type: 'error', text: (err as Error).message } }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-svh bg-neutral-950 px-4 pb-16 pt-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold text-white">Your account</h1>
        <p className="mt-1 text-neutral-400">Your name, sign-in email and password.</p>

        <div className="mt-10">
          <Section title="Name" hint="Shown on the leaderboard and in community posts.">
            <form onSubmit={(e) => { e.preventDefault(); run('name', async () => { await send('POST', { name }); await update(); return 'Name saved.'; }); }}>
              <label htmlFor="name" className={LABEL}>Display name</label>
              <input id="name" type="text" value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} className={INPUT} />
              <SaveButton busy={busy === 'name'}>Save name</SaveButton>
              <Result message={messages.name ?? null} />
            </form>
          </Section>

          <Section title="Email" hint="You sign in with this address.">
            <p className="mb-4 text-sm text-neutral-300">
              Current: <span className="font-medium text-white">{session?.user?.email ?? '—'}</span>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run('email', async () => {
                  const { email } = await send('PUT', { newEmail, currentPassword: emailPassword });
                  await update();
                  setNewEmail('');
                  setEmailPassword('');
                  return `Email changed. Sign in with ${email} from now on.`;
                });
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="new-email" className={LABEL}>New email</label>
                <input id="new-email" type="email" required value={newEmail} autoComplete="email" onChange={(e) => setNewEmail(e.target.value)} className={INPUT} placeholder="name@example.com" />
              </div>
              <div>
                <label htmlFor="email-password" className={LABEL}>Current password</label>
                <input id="email-password" type="password" required value={emailPassword} autoComplete="current-password" onChange={(e) => setEmailPassword(e.target.value)} className={INPUT} />
              </div>
              <SaveButton busy={busy === 'email'}>Change email</SaveButton>
              <Result message={messages.email ?? null} />
            </form>
          </Section>

          <Section title="Password" hint="At least 8 characters, with a number or symbol.">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run('password', async () => {
                  await send('PATCH', { currentPassword, newPassword });
                  setCurrentPassword('');
                  setNewPassword('');
                  return 'Password changed.';
                });
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="current-password" className={LABEL}>Current password</label>
                <input id="current-password" type="password" required value={currentPassword} autoComplete="current-password" onChange={(e) => setCurrentPassword(e.target.value)} className={INPUT} />
              </div>
              <div>
                <label htmlFor="new-password" className={LABEL}>New password</label>
                <input id="new-password" type="password" required minLength={8} maxLength={72} value={newPassword} autoComplete="new-password" onChange={(e) => setNewPassword(e.target.value)} className={INPUT} />
              </div>
              <SaveButton busy={busy === 'password'}>Change password</SaveButton>
              <Result message={messages.password ?? null} />
            </form>
          </Section>

          <Section title="Completed lessons" hint="Every lesson you have finished, newest first.">
            {loadingAchievements ? (
              <Loader2 size={16} className="animate-spin text-neutral-400" />
            ) : achievements.length > 0 ? (
              <>
                <p className="mb-3 text-sm text-neutral-300">
                  {achievements.length} {achievements.length === 1 ? 'lesson' : 'lessons'} completed
                </p>
                <ul className="max-h-96 divide-y divide-neutral-800 overflow-y-auto rounded-lg border border-neutral-800">
                  {achievements.map((ach) => (
                    <li key={ach.id} className="px-4 py-2.5 text-sm">
                      <span className="block text-[13px] text-brand-300">{ach.type}</span>
                      <span className="text-neutral-200">{ach.description.replace(/^Completed mission: /, '')}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-neutral-400">Nothing here yet. Finish a lesson and it will appear in this list.</p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
