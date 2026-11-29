'use client';

import { ReactNode, useState } from 'react';

export type Stage = { name: string; text: string; fragment: ReactNode };

// Horizontal accordion on desktop, stacked bars on a phone; the open stage is a real button state
export function LessonAccordion({ stages }: { stages: Stage[] }) {
  const [open, setOpen] = useState(0);

  return (
    <div className="stages">
      {stages.map((stage, i) => (
        <div key={stage.name} className={i === open ? 'stage is-open' : 'stage'} style={{ ['--tint' as string]: i }}>
          <button
            type="button"
            className="stage-tab"
            aria-expanded={i === open}
            aria-controls={`stage-${i}`}
            onClick={() => setOpen(i)}
          >
            {stage.name}
          </button>
          <div id={`stage-${i}`} className="stage-body" hidden={i !== open}>
            <div className="stage-copy">
              <h3>{stage.name}</h3>
              <p>{stage.text}</p>
            </div>
            <div className="stage-fragment">{stage.fragment}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
