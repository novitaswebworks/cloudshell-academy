'use client';

import { LessonProvider, useLesson } from '@/context/LessonContext';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { AITutor } from './AITutor';
import { InteractiveTerminal } from './InteractiveTerminal';
import Link from 'next/link';
import { useState } from 'react';

type LessonLink = { href: string; title: string } | null;

interface LessonClientProps {
  children: React.ReactNode;
  steps: { id: string; title: string; expectedCommand?: string }[];
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  moduleTitle: string;
  initialCompleted?: boolean;
  initialCompletedSteps?: string[];
  prevLesson: LessonLink;
  nextLesson: LessonLink;
}

export function LessonClient({ children, steps, lessonId, lessonTitle, courseTitle, moduleTitle, initialCompleted, initialCompletedSteps, prevLesson, nextLesson }: LessonClientProps) {
  return (
    <LessonProvider
      initialSteps={steps}
      lessonId={lessonId}
      lessonTitle={`${courseTitle} › ${lessonTitle}`}
      initialCompleted={initialCompleted}
      initialCompletedSteps={initialCompletedSteps}
    >
      <LessonLayout lessonId={lessonId} lessonTitle={lessonTitle} moduleTitle={moduleTitle} prevLesson={prevLesson} nextLesson={nextLesson}>
        {children}
      </LessonLayout>
    </LessonProvider>
  );
}

// Reading on the left; the lab (terminal, then the steps that check it) on the right, so typing and
// checking happen in one place. On phones the lab follows the lesson text.
function LessonLayout({ children, lessonId, lessonTitle, moduleTitle, prevLesson, nextLesson }: {
  children: React.ReactNode;
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  prevLesson: LessonLink;
  nextLesson: LessonLink;
}) {
  return (
    <div className="flex flex-1 flex-col bg-neutral-950 lg:grid lg:h-[calc(100vh-64px)] lg:grid-cols-[minmax(0,1fr)_minmax(440px,46%)] lg:overflow-hidden">
      <div className="min-w-0 lg:overflow-y-auto">
        <article className="mx-auto max-w-[44rem] px-5 pb-16 pt-10 sm:px-8 lg:pt-12">
          {/* The course's lesson title, so it matches the sidebar, course page and dashboard */}
          <p className="text-sm text-neutral-400">{moduleTitle}</p>
          <h1 className="mt-2 text-[clamp(28px,3.2vw,40px)] font-semibold leading-tight tracking-tight text-white">{lessonTitle}</h1>
          <div className="mt-8 [&_.prose>h1:first-child]:hidden">{children}</div>
          <LessonNav prevLesson={prevLesson} nextLesson={nextLesson} className="mt-14 hidden lg:flex" />
        </article>
      </div>

      <aside className="flex flex-col border-t border-neutral-800 bg-neutral-900 lg:h-full lg:min-h-0 lg:border-l lg:border-t-0" aria-label="Your lab">
        <InteractiveTerminal lessonId={lessonId} className="h-[60svh] lg:h-auto lg:flex-1" />
        <StepsPanel nextLesson={nextLesson} />
      </aside>

      {/* On phones the lab comes right after the text, so lesson navigation moves below it */}
      <LessonNav prevLesson={prevLesson} nextLesson={nextLesson} className="flex px-5 py-10 lg:hidden" />

      <AITutor />
    </div>
  );
}

function LessonNav({ prevLesson, nextLesson, className }: { prevLesson: LessonLink; nextLesson: LessonLink; className: string }) {
  return (
    <nav className={`flex-col gap-4 border-t border-neutral-800 pt-8 sm:flex-row sm:items-start sm:justify-between ${className}`} aria-label="Lesson navigation">
      {prevLesson ? (
        <Link href={prevLesson.href} className="group flex max-w-xs gap-2 text-sm text-neutral-400 hover:text-white">
          <ChevronLeft size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <span className="block text-[13px] text-neutral-500 group-hover:text-neutral-300">Previous lesson</span>
            {prevLesson.title}
          </span>
        </Link>
      ) : <span />}
      {nextLesson ? (
        <Link href={nextLesson.href} className="group flex max-w-xs gap-2 text-right text-sm text-neutral-300 hover:text-white sm:ml-auto">
          <span>
            <span className="block text-[13px] text-neutral-500 group-hover:text-neutral-300">Next lesson</span>
            {nextLesson.title}
          </span>
          <ChevronRight size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        </Link>
      ) : (
        <Link href="/dashboard" className="text-sm text-neutral-300 hover:text-white">Back to My learning</Link>
      )}
    </nav>
  );
}

function StepsPanel({ nextLesson }: { nextLesson: LessonLink }) {
  const { steps, completedSteps, isLessonComplete, evaluateStep, isEvaluating } = useLesson();
  const [feedback, setFeedback] = useState<Record<string, { text: string; ok: boolean }>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});
  const doneCount = steps.filter((s) => completedSteps.includes(s.id)).length;
  // The first unfinished step is the one to work on; the others stay readable but closed
  const activeId = steps.find((s) => !completedSteps.includes(s.id))?.id;

  const check = async (stepId: string) => {
    const result = await evaluateStep(stepId);
    setFeedback((f) => ({ ...f, [stepId]: { text: result.message, ok: result.success } }));
  };

  return (
    <section className="max-h-[45%] min-h-0 overflow-y-auto border-t border-white/10 p-5" aria-labelledby="steps-title">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="steps-title" className="text-[15px] font-semibold text-white">Steps</h2>
        <span className="text-[13px] tabular-nums text-neutral-400">{doneCount} of {steps.length} done</span>
      </div>

      {isLessonComplete && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-brand-600 px-4 py-3 text-white">
          <span className="font-medium">Lesson complete</span>
          {nextLesson ? (
            <Link href={nextLesson.href} className="flex items-center gap-1 rounded-md bg-white/15 px-3 py-1.5 text-sm font-medium hover:bg-white/25">
              Next lesson <ChevronRight size={15} aria-hidden="true" />
            </Link>
          ) : (
            <Link href="/dashboard" className="rounded-md bg-white/15 px-3 py-1.5 text-sm font-medium hover:bg-white/25">Course finished</Link>
          )}
        </div>
      )}

      <ol className="space-y-2">
        {steps.map((step, i) => {
          const done = completedSteps.includes(step.id);
          const active = step.id === activeId;
          const pending = isEvaluating === step.id;
          const fb = feedback[step.id];
          return (
            <li key={step.id} className={`rounded-md ${active ? 'bg-neutral-800 p-4' : 'px-4 py-2.5'}`}>
              <div className="flex items-start gap-3">
                <span
                  className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] ${done ? 'bg-brand-500 text-white' : active ? 'bg-white text-neutral-950' : 'bg-neutral-700 text-neutral-300'}`}
                  aria-label={done ? 'Done' : undefined}
                >
                  {done ? <Check size={12} strokeWidth={3} /> : i + 1}
                </span>
                <p className={`text-[15px] ${done ? 'text-neutral-400' : 'text-white'}`}>{step.title}</p>
              </div>

              {active && (
                <div className="mt-3 space-y-3 pl-8">
                  {step.expectedCommand && (
                    hintsOpen[step.id] ? (
                      <code className="block whitespace-pre-wrap break-words rounded bg-black/40 px-3 py-2 font-mono text-[13px] text-brand-200">{step.expectedCommand}</code>
                    ) : (
                      <button onClick={() => setHintsOpen((h) => ({ ...h, [step.id]: true }))} className="text-[13px] text-neutral-400 underline underline-offset-4 hover:text-white">
                        Stuck? Show the command
                      </button>
                    )
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => check(step.id)}
                      disabled={pending}
                      className="flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-500 disabled:opacity-60"
                    >
                      {pending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                      {pending ? 'Checking…' : 'Check this step'}
                    </button>
                    {fb && !fb.ok && <p className="text-[13px] text-amber-300" role="status">{fb.text}</p>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
