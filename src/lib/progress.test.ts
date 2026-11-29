import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCompletedSteps } from './progress';
import { labForCourse } from './orchestrator';

const lesson = ['check-files', 'find-secret'];

test('one passed step is saved but does not complete the lesson', () => {
  assert.deepEqual(mergeCompletedSteps([], 'check-files', lesson), { completedSteps: ['check-files'], lessonComplete: false });
});

test('passing the last step completes the lesson', () => {
  assert.deepEqual(mergeCompletedSteps(['check-files'], 'find-secret', lesson), {
    completedSteps: ['check-files', 'find-secret'],
    lessonComplete: true,
  });
});

test('passing a step twice does not duplicate it', () => {
  assert.deepEqual(mergeCompletedSteps(['check-files'], 'check-files', lesson).completedSteps, ['check-files']);
});

test('steps removed from the lesson are dropped', () => {
  assert.deepEqual(mergeCompletedSteps(['old-step'], 'check-files', lesson).completedSteps, ['check-files']);
});

test('a lesson with no steps is never complete', () => {
  assert.equal(mergeCompletedSteps([], 'x', []).lessonComplete, false);
});

test('labs: the shared image, dind for Docker, internet only where lessons need it', () => {
  assert.deepEqual(labForCourse('terraform-mastery'), { image: 'cloudshell-lab:1', envType: 'aws', internet: true, memoryMb: 1536 });
  assert.deepEqual(labForCourse('git-essentials'), { image: 'cloudshell-lab:1', envType: 'standard', internet: false, memoryMb: 256 });
  assert.equal(labForCourse('docker-fundamentals').image, 'docker:dind');
  assert.equal(labForCourse('unknown-course').internet, false);
});
