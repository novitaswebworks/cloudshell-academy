'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { LONG_LISTING, Line, STEPS, run } from './shellScript';

// A browser-only replay of Linux lesson 1 ("Ghost Protocol"). The real lesson runs in the
// student's own container; this one fakes the filesystem so a visitor can try it without an account.

export function PlayableShell({ firstLessonUrl }: { firstLessonUrl: string }) {
  const [lines, setLines] = useState<Line[]>([
    { kind: 'note', text: 'Mission: there is a secret file in this folder. Find it.' },
    { kind: 'note', text: 'Start with ls and press Enter.' },
  ]);
  const [passed, setPassed] = useState<string[]>([]);
  const [value, setValue] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const done = passed.length === STEPS.length;

  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [lines]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const command = value;
    setValue('');
    setCursor(-1);
    if (command.trim()) setHistory((h) => [command, ...h].slice(0, 20));
    if (command.trim() === 'clear') {
      setLines([]);
      return;
    }
    const { output, passes } = run(command);
    const next: Line[] = [{ kind: 'in', text: command }, ...output.map((text) => ({ kind: 'out' as const, text }))];
    const newlyPassed = (passes ?? []).filter((id) => !passed.includes(id));
    for (const id of newlyPassed) {
      const step = STEPS.find((s) => s.id === id)!;
      next.push({ kind: 'note', text: `check: ${step.check}  passed. ${step.title}.` });
    }
    if (newlyPassed.length) setPassed((p) => [...p, ...newlyPassed]);
    if (newlyPassed.length === 1 && newlyPassed[0] === 'check-files') {
      next.push({ kind: 'note', text: 'Plain ls hides the owner and size. Try ls -l.' });
    }
    setLines((l) => [...l, ...next]);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      const i = Math.min(cursor + 1, history.length - 1);
      setCursor(i);
      setValue(history[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const i = cursor - 1;
      setCursor(i);
      setValue(i >= 0 ? history[i] : '');
    }
  };

  return (
    <div className="shell" data-ui onClick={() => input.current?.focus()}>
      <div className="shell-bar">
        <span>agent@cloudcorp: ~/cloudcorp</span>
        <span className="shell-steps" aria-label="Lesson steps">
          {STEPS.map((s) => (
            <span key={s.id} className={passed.includes(s.id) ? 'step is-done' : 'step'}>
              {s.title}{passed.includes(s.id) ? ': passed' : ''}
            </span>
          ))}
        </span>
      </div>
      <div className="shell-screen" ref={screen} role="log" aria-live="polite" aria-label="Terminal output">
        {lines.map((l, i) => (
          <p key={i} className={`shell-line ${l.kind}`}>
            {l.kind === 'in' && <span className="prompt" aria-hidden="true">$ </span>}
            {l.text}
          </p>
        ))}
        {done ? (
          <p className="shell-line done">
            Mission complete. That was lesson 1 of 26 in Terminal Tactics.{' '}
            <Link href={firstLessonUrl}>Carry on in your own container →</Link>
          </p>
        ) : (
          <form onSubmit={submit} className="shell-input">
            <span className="prompt" aria-hidden="true">$ </span>
            <input
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Type a command and press Enter"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </form>
        )}
      </div>
      <noscript>
        <p className="shell-line out">$ ls -l</p>
        {LONG_LISTING.map((l) => <p key={l} className="shell-line out">{l}</p>)}
      </noscript>
    </div>
  );
}
