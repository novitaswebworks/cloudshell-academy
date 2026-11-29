'use client';

import { createContext, useContext, useRef, useState, ReactNode } from 'react';

interface LessonContextType {
  completedSteps: string[];
  evaluateStep: (stepId: string) => Promise<{ success: boolean; message: string }>;
  steps: Step[];
  lessonTitle: string;
  isLessonComplete: boolean;
  isEvaluating: string | null;
  // Recent terminal output, so the AI tutor can see what the student sees
  appendTerminalOutput: (text: string) => void;
  getTerminalOutput: () => string;
}

export interface Step {
  id: string;
  title: string;
  expectedCommand?: string;
}

const TERMINAL_LOG_LIMIT = 3000;
// Strips colours and cursor-control codes so the tutor gets plain text
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g;

const LessonContext = createContext<LessonContextType | undefined>(undefined);

export function LessonProvider({
  children,
  initialSteps,
  lessonId,
  lessonTitle,
  initialCompleted = false,
  initialCompletedSteps = [],
}: {
  children: ReactNode,
  initialSteps: Step[],
  lessonId: string,
  lessonTitle: string,
  initialCompleted?: boolean,
  initialCompletedSteps?: string[],
}) {
  const [completedSteps, setCompletedSteps] = useState<string[]>(initialCompletedSteps);
  const [isLessonComplete, setIsLessonComplete] = useState(initialCompleted);
  const [isEvaluating, setIsEvaluating] = useState<string | null>(null);
  const terminalLog = useRef('');

  // The server checks the step inside the lab container and saves progress; we only mirror its answer
  const evaluateStep = async (stepId: string) => {
    setIsEvaluating(stepId);
    try {
      const res = await fetch('/api/session/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, stepId }),
      });
      const data = await res.json();

      if (data.success) {
        setCompletedSteps(data.completedSteps);
        if (data.lessonComplete) setIsLessonComplete(true);
      }

      return {
        success: Boolean(data.success),
        message: data.message || data.error || (data.success ? 'Step completed!' : 'Validation failed.'),
      };
    } catch {
      return { success: false, message: 'Network error during evaluation.' };
    } finally {
      setIsEvaluating(null);
    }
  };

  const appendTerminalOutput = (text: string) => {
    terminalLog.current = (terminalLog.current + text.replace(ANSI, '')).slice(-TERMINAL_LOG_LIMIT);
  };

  return (
    <LessonContext.Provider value={{
      completedSteps,
      evaluateStep,
      steps: initialSteps,
      lessonTitle,
      isLessonComplete,
      isEvaluating,
      appendTerminalOutput,
      getTerminalOutput: () => terminalLog.current,
    }}>
      {children}
    </LessonContext.Provider>
  );
}

export function useLesson() {
  const context = useContext(LessonContext);
  if (context === undefined) {
    throw new Error('useLesson must be used within a LessonProvider');
  }
  return context;
}
