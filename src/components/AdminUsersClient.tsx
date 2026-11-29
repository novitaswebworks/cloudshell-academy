'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Loader2, Search, Trash2, Pencil, Check, X } from 'lucide-react';

interface Student {
  id: string;
  name: string | null;
  email: string;
  role: string;
  createdAt: string;
  lessonsDone: number;
  lastActive: string | null;
}

type Filter = 'all' | 'STUDENT' | 'ADMIN';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
function ago(iso: string | null) {
  if (!iso) return '—';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : fmtDate(iso);
}

// Pale, stable tint per person, so the same student is recognisable across the list
const tint = (id: string) => `hsl(${[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)} 45% 30%)`;

async function patch(body: Record<string, string>) {
  const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not save the change.');
  return data;
}

export default function AdminUsersClient() {
  const { data: session } = useSession();
  const [users, setUsers] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; email: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/users')
      .then((res) => res.json())
      .then((data) => (data.success ? setUsers(data.users) : setLoadError(data.error || 'Could not load students.')))
      .catch(() => setLoadError('Could not load students.'))
      .finally(() => setIsLoading(false));
  }, []);

  const act = async (id: string, work: () => Promise<void>) => {
    setBusyId(id);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  const setRole = (u: Student, role: string) =>
    act(u.id, async () => {
      await patch({ userId: u.id, role });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role } : x)));
      setNotice({ ok: true, text: `${u.name || u.email} is now ${role === 'ADMIN' ? 'an admin' : 'a student'}.` });
    });

  const saveEmail = () =>
    editing &&
    act(editing.id, async () => {
      const { user } = await patch({ userId: editing.id, email: editing.email });
      setUsers((list) => list.map((x) => (x.id === editing.id ? { ...x, email: user.email } : x)));
      setNotice({ ok: true, text: `Email changed to ${user.email}.` });
      setEditing(null);
    });

  const remove = (u: Student) => {
    if (!confirm(`Delete ${u.name || u.email}? Their progress and posts are deleted too. This cannot be undone.`)) return;
    act(u.id, async () => {
      const res = await fetch(`/api/admin/users?userId=${u.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!data.success) throw new Error(data.error || 'Could not delete the account.');
      setUsers((list) => list.filter((x) => x.id !== u.id));
      setNotice({ ok: true, text: `${u.name || u.email} was deleted.` });
    });
  };

  const q = search.trim().toLowerCase();
  const shown = users.filter(
    (u) => (filter === 'all' || u.role === filter) && (!q || u.name?.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
  );
  const counts = { all: users.length, STUDENT: users.filter((u) => u.role === 'STUDENT').length, ADMIN: users.filter((u) => u.role === 'ADMIN').length };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Students</h1>
          <p className="mt-1 text-sm text-neutral-400">Everyone with an account, newest first.</p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search students</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" size={16} />
          <input
            type="search"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-neutral-700 bg-neutral-950 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-brand-500"
          />
        </label>
      </div>

      <div className="flex gap-1" role="tablist" aria-label="Filter by role">
        {(['all', 'STUDENT', 'ADMIN'] as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-md px-3 py-1.5 text-sm ${filter === f ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'}`}
          >
            {f === 'all' ? 'Everyone' : f === 'STUDENT' ? 'Students' : 'Admins'} <span className="tabular-nums text-neutral-500">{counts[f]}</span>
          </button>
        ))}
      </div>

      {notice && <p role="status" className={`text-sm ${notice.ok ? 'text-emerald-400' : 'text-red-400'}`}>{notice.text}</p>}

      <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="border-b border-neutral-800">
            <tr className="text-[13px] text-neutral-400">
              <th className="px-4 py-2.5 font-medium">Name and email</th>
              <th className="px-4 py-2.5 text-right font-medium">Lessons done</th>
              <th className="px-4 py-2.5 font-medium">Last active</th>
              <th className="px-4 py-2.5 font-medium">Joined</th>
              <th className="px-4 py-2.5 font-medium">Role</th>
              <th className="px-4 py-2.5 text-right font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {isLoading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-neutral-400"><Loader2 className="mx-auto mb-2 animate-spin" size={20} />Loading students…</td></tr>
            ) : loadError ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-red-400">{loadError}</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-neutral-400">{users.length ? 'Nobody matches this search.' : 'No accounts yet.'}</td></tr>
            ) : (
              shown.map((u) => {
                const me = u.id === session?.user?.id;
                const busy = busyId === u.id;
                return (
                  <tr key={u.id} className="hover:bg-neutral-800/40">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white" style={{ background: tint(u.id) }} aria-hidden="true">
                          {(u.name || u.email)[0].toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-white">{u.name || '—'}{me && <span className="ml-2 text-[12px] text-neutral-500">you</span>}</p>
                          {editing?.id === u.id ? (
                            <form className="mt-1 flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); saveEmail(); }}>
                              <label className="sr-only" htmlFor={`email-${u.id}`}>New email for {u.name || u.email}</label>
                              <input
                                id={`email-${u.id}`}
                                type="email"
                                autoFocus
                                required
                                value={editing.email}
                                onChange={(e) => setEditing({ id: u.id, email: e.target.value })}
                                onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}
                                className="w-56 rounded border border-neutral-600 bg-neutral-950 px-2 py-1 text-[13px] text-white outline-none focus:border-brand-500"
                              />
                              <button type="submit" disabled={busy} className="rounded p-1 text-emerald-400 hover:bg-neutral-800" aria-label="Save email"><Check size={15} /></button>
                              <button type="button" onClick={() => setEditing(null)} className="rounded p-1 text-neutral-400 hover:bg-neutral-800" aria-label="Cancel"><X size={15} /></button>
                            </form>
                          ) : (
                            <p className="truncate text-[13px] text-neutral-500">{u.email}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-white">{u.lessonsDone}</td>
                    <td className="px-4 py-2.5 text-neutral-300">{ago(u.lastActive)}</td>
                    <td className="px-4 py-2.5 text-neutral-300">{fmtDate(u.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <label className="sr-only" htmlFor={`role-${u.id}`}>Role of {u.name || u.email}</label>
                      <select
                        id={`role-${u.id}`}
                        value={u.role}
                        disabled={busy || me}
                        title={me ? 'You cannot change your own role' : undefined}
                        onChange={(e) => setRole(u, e.target.value)}
                        className="rounded-md border border-neutral-700 bg-neutral-950 px-2 py-1 text-[13px] text-neutral-200 outline-none focus:border-brand-500 disabled:opacity-60"
                      >
                        <option value="STUDENT">Student</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => setEditing({ id: u.id, email: u.email })}
                          disabled={busy}
                          className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                          aria-label={`Change email of ${u.name || u.email}`}
                          title="Change email"
                        >
                          <Pencil size={15} />
                        </button>
                        {!me && (
                          <button
                            onClick={() => remove(u)}
                            disabled={busy}
                            className="rounded-md p-1.5 text-neutral-400 hover:bg-red-500/10 hover:text-red-400"
                            aria-label={`Delete ${u.name || u.email}`}
                            title="Delete account"
                          >
                            {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-neutral-500">To change your own email or password, use <a href="/settings" className="text-neutral-300 underline underline-offset-2">your account settings</a>.</p>
    </div>
  );
}
