'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

type Track = { label: string; url: string };

// The product's own "create your lab" step, already open; its button carries the choice into sign-up
export function FirstLabDialog({ tracks }: { tracks: Track[] }) {
  const router = useRouter();
  const [name, setName] = useState('Sam');
  const [track, setTrack] = useState(0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ name: name.trim(), next: tracks[track].url });
    router.push(`/register?${params}`);
  };

  return (
    <form className="lab-dialog" data-ui onSubmit={submit} aria-labelledby="lab-dialog-title">
      <h3 id="lab-dialog-title">Create your lab</h3>
      <label htmlFor="lab-name">Your name</label>
      <input id="lab-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      <span className="lab-label" id="lab-track-label">First course</span>
      <div className="segmented" role="radiogroup" aria-labelledby="lab-track-label">
        {tracks.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="radio"
            aria-checked={track === i}
            className={track === i ? 'is-on' : ''}
            onClick={() => setTrack(i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <button type="submit" className="lab-submit">Start my first lab</button>
    </form>
  );
}
