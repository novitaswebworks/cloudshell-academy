'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { User, Shield, Key, CheckCircle, AlertCircle, Loader2, Award } from 'lucide-react';

export default function SettingsPage() {
  const { data: session, update } = useSession();
  // null until the user edits it, so a background session refresh can't overwrite what they are typing
  const [nameDraft, setName] = useState<string | null>(null);
  const name = nameDraft ?? session?.user?.name ?? '';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [achievements, setAchievements] = useState<{ id: string; type: string; description: string }[]>([]);
  const [loadingAchievements, setLoadingAchievements] = useState(true);

  // Load once; it previously refetched every time the session object refreshed
  useEffect(() => {
    fetch('/api/user/achievements')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setAchievements(data.achievements);
      })
      .catch(() => console.error('Failed to fetch achievements'))
      .finally(() => setLoadingAchievements(false));
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setMessage(null);

    try {
      const res = await fetch('/api/user/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      await update({ name });
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      setMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setMessage(null);

    try {
      const res = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessage({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setMessage({ type: 'error', text: (err as Error).message });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="min-h-svh bg-neutral-50 dark:bg-neutral-950 pt-24 pb-12 px-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <Shield className="text-brand-500" size={32} />
            Operative Profile
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-2">Manage your credentials and mission identity.</p>
        </div>

        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-2 ${
            message.type === 'success' 
              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
              : 'bg-red-500/10 text-red-600 border border-red-500/20'
          }`}>
            {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <p className="text-sm font-bold">{message.text}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Left Column: Public Identity */}
          <div className="md:col-span-2 space-y-8">
            <div className="rounded-lg p-8 border border-neutral-200/50 dark:border-white/5">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-6 flex items-center gap-2">
                <User size={20} className="text-brand-500" />
                Mission Alias
              </h2>
              
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 mb-1.5 ml-1">Display Name</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-neutral-100 dark:bg-black/50 border border-neutral-200 dark:border-white/10 rounded-lg px-4 py-3 text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500 transition-all outline-none"
                    placeholder="Enter your alias..."
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isUpdating}
                  className="bg-brand-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-brand-700 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 "
                >
                  {isUpdating && <Loader2 size={16} className="animate-spin" />}
                  Update Alias
                </button>
              </form>
            </div>

            <div className="rounded-lg p-8 border border-neutral-200/50 dark:border-white/5">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-6 flex items-center gap-2">
                <Key size={20} className="text-brand-500" />
                Access Credentials
              </h2>
              
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 mb-1.5 ml-1">Current Password</label>
                  <input 
                    type="password" 
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-neutral-100 dark:bg-black/50 border border-neutral-200 dark:border-white/10 rounded-lg px-4 py-3 text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500 transition-all outline-none"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 mb-1.5 ml-1">New Password</label>
                  <input 
                    type="password" 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-neutral-100 dark:bg-black/50 border border-neutral-200 dark:border-white/10 rounded-lg px-4 py-3 text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500 transition-all outline-none"
                    placeholder="••••••••"
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isUpdating}
                  className="bg-neutral-900 dark:bg-white dark:text-black text-white font-bold py-3 px-6 rounded-lg hover:opacity-90 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 "
                >
                  {isUpdating && <Loader2 size={16} className="animate-spin" />}
                  Change Password
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Achievements Summary */}
          <div className="space-y-8">
            <div className="rounded-lg p-8 border border-neutral-200/50 dark:border-white/5 bg-neutral-50 dark:bg-neutral-900">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-6 flex items-center gap-2">
                <Award size={20} className="text-amber-500" />
                Completed lessons
              </h2>
              
              {/* Real record only: one line per lesson finished, newest first */}
              {loadingAchievements ? (
                <Loader2 size={16} className="animate-spin text-neutral-400" />
              ) : achievements.length > 0 ? (
                <>
                  <p className="mb-4 text-sm text-neutral-300">
                    {achievements.length} {achievements.length === 1 ? 'lesson' : 'lessons'} completed
                  </p>
                  <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {achievements.map((ach) => (
                      <li key={ach.id} className="rounded-md bg-neutral-800 px-3 py-2.5 text-sm">
                        <span className="block text-[13px] text-brand-300">{ach.type}</span>
                        <span className="text-neutral-200">{ach.description.replace(/^Completed mission: /, '')}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-neutral-400">Nothing here yet. Finish a lesson and it will appear in this list.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
