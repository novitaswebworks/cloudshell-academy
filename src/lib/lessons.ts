import fs from 'fs/promises';
import path from 'path';
import matter from 'gray-matter';

// How a lesson's frontmatter describes its steps:
//   validationCommand: a shell command run in the student's container; exit 0 means the step passed.
//   ranCommand:        for steps that change nothing (ls, git log, docker ps): passes once the student has
//                      run a command starting like this in this lesson, read from the lab's shell history.
//   setup:             optional shell run each time the lesson's lab starts; must be safe to repeat.
export type LessonStep = {
  id: string;
  title: string;
  expectedCommand?: string;
  validationCommand?: string;
  ranCommand?: string;
};

export type LessonContent = { steps: LessonStep[]; setup?: string; body: string; title?: string };

// Every lab shell appends each command to this file as it runs (see the container env in orchestrator.ts)
export const HISTORY_FILE = '/workspace/.lab_history';

// Lab shells append each command to HISTORY_FILE as it runs (bash via PROMPT_COMMAND; busybox sh saves per command)
export const HISTORY_ENV = [`HISTFILE=${HISTORY_FILE}`, 'PROMPT_COMMAND=history -a', 'HISTCONTROL='];

export async function readLesson(contentPath: string): Promise<LessonContent> {
  const source = await fs.readFile(path.join(process.cwd(), 'src/content/courses', contentPath), 'utf8');
  const { data, content } = matter(source);
  return { steps: data.steps || [], setup: data.setup, body: content, title: data.title };
}

const SAFE_SLUG = /^[a-z0-9-]+$/;

function shellQuote(s: string) {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

// "git log --oneline" -> ^[[:space:]]*git[[:space:]]+log[[:space:]]+--oneline  (extra flags after it still match)
export function commandPattern(command: string) {
  const firstLine = command.split('\n')[0].trim();
  // Bracket each special character ([.] rather than \.), which no grep version warns about
  const escaped = firstLine.replace(/[.*+?${}()|[\]\\]/g, '[$&]').replace(/\^/g, '\\^');
  return '^[[:space:]]*' + escaped.split(/\s+/).join('[[:space:]]+');
}

// Written into the history when a lesson's lab starts, so a lesson only counts commands run since
export function lessonMarker(lessonSlug: string) {
  if (!SAFE_SLUG.test(lessonSlug)) throw new Error(`Unsafe lesson slug: ${lessonSlug}`);
  return `#lesson ${lessonSlug}`;
}

export function startLessonCommand(lessonSlug: string, setup?: string) {
  const marker = shellQuote(lessonMarker(lessonSlug));
  // Only when switching lessons: a page reload must not hide the commands already run in this one
  const mark = `[ "$(grep '^#lesson ' ${HISTORY_FILE} 2>/dev/null | tail -1)" = ${marker} ] || echo ${marker} >> ${HISTORY_FILE}`;
  return setup ? `${mark}; ${setup}` : mark;
}

// The shell command that decides whether a step passed, or null when the step has no check
export function stepCheckCommand(step: LessonStep, lessonSlug: string): string | null {
  if (step.ranCommand) {
    const marker = shellQuote(`^${lessonMarker(lessonSlug)}$`);
    return [
      `f=${HISTORY_FILE}`,
      `n=$(grep -n ${marker} "$f" 2>/dev/null | tail -1 | cut -d: -f1)`,
      `tail -n +"\${n:-1}" "$f" 2>/dev/null | grep -qE ${shellQuote(commandPattern(step.ranCommand))}`,
    ].join('; ');
  }
  return step.validationCommand?.trim() || null;
}
