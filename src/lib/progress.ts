// Adds a newly passed step to a student's saved steps for one lesson.
// Unknown ids (steps removed from the lesson since) are dropped, so a lesson can't stay "complete" on stale data.
export function mergeCompletedSteps(saved: string[], passedStepId: string, lessonStepIds: string[]) {
  const completedSteps = Array.from(new Set([...saved, passedStepId])).filter((id) => lessonStepIds.includes(id));
  const lessonComplete = lessonStepIds.length > 0 && lessonStepIds.every((id) => completedSteps.includes(id));
  return { completedSteps, lessonComplete };
}
