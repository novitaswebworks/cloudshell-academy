'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCcw } from 'lucide-react';

// Re-reads the course files into the database (after lessons change); the screen refreshes its numbers after
export function SyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const sync = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch('/api/admin/sync', { method: 'POST' });
      const data = await res.json();
      setResult(data.success ? { ok: true, text: `${data.results.length} courses synced` } : { ok: false, text: data.error || 'Sync failed' });
      if (data.success) router.refresh();
    } catch {
      setResult({ ok: false, text: 'Network error during sync' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {result && <span role="status" className={`text-sm ${result.ok ? 'text-neutral-400' : 'text-red-400'}`}>{result.text}</span>}
      <button
        onClick={sync}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-md border border-neutral-700 px-3.5 py-2 text-sm font-medium text-white transition hover:border-neutral-500 hover:bg-neutral-800 disabled:opacity-50"
      >
        <RefreshCcw size={15} className={busy ? 'animate-spin' : ''} />
        {busy ? 'Syncing…' : 'Sync lessons'}
      </button>
    </div>
  );
}
