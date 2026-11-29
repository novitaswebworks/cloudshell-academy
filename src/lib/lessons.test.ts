import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandPattern, startLessonCommand, stepCheckCommand, HISTORY_FILE } from './lessons';

// Runs the generated shell against a temporary history file instead of the lab's /workspace one
function sh(cmd: string, history: string) {
  const dir = mkdtempSync(join(tmpdir(), 'lab-'));
  const file = join(dir, 'history');
  writeFileSync(file, history);
  try {
    execFileSync('/bin/sh', ['-c', cmd.split(HISTORY_FILE).join(file)], { stdio: 'pipe' });
    return { ok: true, file: readFileSync(file, 'utf8') };
  } catch {
    return { ok: false, file: readFileSync(file, 'utf8') };
  }
}

const step = (ranCommand: string) => ({ id: 's', title: 't', ranCommand });

test('a ran-command step passes only after the command is run in this lesson', () => {
  const check = stepCheckCommand(step('git log --oneline'), 'git-2-1')!;
  assert.equal(sh(check, '#lesson git-2-1\ngit status\n').ok, false);
  assert.equal(sh(check, '#lesson git-2-1\ngit log --oneline -5\n').ok, true);
  assert.equal(sh(check, '#lesson git-2-1\n  git   log  --oneline\n').ok, true);
});

test('commands from an earlier lesson do not count', () => {
  const check = stepCheckCommand(step('ls -a'), 'linux-1-2')!;
  assert.equal(sh(check, 'ls -a\n#lesson linux-1-2\npwd\n').ok, false);
});

test('special characters in a command are matched literally', () => {
  const check = stepCheckCommand(step("awk -F: '$3 >= 1000 {print $1}' /etc/passwd"), 'linux-7-2')!;
  assert.equal(sh(check, "#lesson linux-7-2\nawk -F: '$3 >= 1000 {print $1}' /etc/passwd\n").ok, true);
  assert.equal(sh(check, '#lesson linux-7-2\nawk -F: x /etc/passwd\n').ok, false);
  assert.match(commandPattern('ls -l | grep .txt'), /\[\|\]/);
});

test('starting a lesson writes its marker once, even across reloads', () => {
  let r = sh(startLessonCommand('linux-1-1'), '');
  r = sh(startLessonCommand('linux-1-1'), r.file);
  assert.equal(r.file, '#lesson linux-1-1\n');
  r = sh(startLessonCommand('linux-1-2', 'true'), r.file);
  assert.equal(r.file, '#lesson linux-1-1\n#lesson linux-1-2\n');
});

test('validation commands pass through unchanged and unsafe slugs are refused', () => {
  assert.equal(stepCheckCommand({ id: 'a', title: 'b', validationCommand: ' test -f x ' }, 'l-1'), 'test -f x');
  assert.equal(stepCheckCommand({ id: 'a', title: 'b' }, 'l-1'), null);
  assert.throws(() => startLessonCommand("x'; rm -rf /"));
});
