'use client';

import { CheckCircle2, HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface QuizProps {
  question: string;
  options: string[];
  correctAnswer: number;
}

export function Quiz({ question, options = [], correctAnswer }: QuizProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!options || options.length === 0) {
    return null; // Or some fallback UI
  }

  return (
    <div className="my-8 rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-4 flex items-center gap-2">
        <HelpCircle className="text-brand-500" size={20} />
        <h3 className="text-lg font-semibold">{question}</h3>
      </div>
      <div className="space-y-3">
        {options.map((option, index) => (
          <button
            key={index}
            onClick={() => !submitted && setSelected(index)}
            className={`w-full rounded-lg border p-4 text-left transition-all ${
              selected === index
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                : 'border-neutral-200 hover:border-brand-200 dark:border-neutral-800'
            } ${
              submitted && index === correctAnswer
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                : ''
            } ${
              submitted && selected === index && index !== correctAnswer
                ? 'border-red-500 bg-red-50 dark:bg-red-900/20'
                : ''
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      {!submitted ? (
        <button
          onClick={() => selected !== null && setSubmitted(true)}
          disabled={selected === null}
          className="mt-6 w-full rounded-lg bg-brand-600 py-3 font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          Submit Answer
        </button>
      ) : (
        <div className={`mt-6 flex items-center gap-2 font-semibold ${
          selected === correctAnswer ? 'text-emerald-600' : 'text-red-600'
        }`}>
          <CheckCircle2 size={20} />
          {selected === correctAnswer ? 'Correct! Well done.' : 'Oops! Try again next time.'}
        </div>
      )}
    </div>
  );
}
