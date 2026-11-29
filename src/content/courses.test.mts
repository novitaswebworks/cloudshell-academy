import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { compile } from '@mdx-js/mdx';

// Every lesson listed in every course.json: its file exists, its steps can each be checked, its MDX compiles
const root = path.join(process.cwd(), 'src/content/courses');
const lessons = fs.readdirSync(root).flatMap((course) => {
  const json = JSON.parse(fs.readFileSync(path.join(root, course, 'course.json'), 'utf8'));
  return json.modules.flatMap((m: { lessons?: { slug: string; file: string }[] }) => m.lessons ?? []);
});

test('there are lessons to check', () => {
  assert.ok(lessons.length >= 97);
});

for (const lesson of lessons) {
  test(`${lesson.slug} (${lesson.file})`, async () => {
    const source = fs.readFileSync(path.join(root, lesson.file), 'utf8');
    const { data, content } = matter(source);
    assert.ok(data.title, 'has a title');
    assert.ok(Array.isArray(data.steps) && data.steps.length > 0, 'has steps');
    const ids = new Set<string>();
    for (const step of data.steps) {
      assert.ok(step.id && !ids.has(step.id), `step ids are unique: ${step.id}`);
      ids.add(step.id);
      const check = step.ranCommand ?? step.validationCommand;
      assert.ok(typeof check === 'string' && check.trim(), `${step.id} has a check`);
      assert.notEqual(check.trim(), 'true', `${step.id} does not auto-pass`);
    }
    assert.ok(!source.includes('ls-test-aws'), 'uses the fixed LocalStack name, not ls-test-aws');
    assert.ok(content.includes('<Terminal'), 'has a terminal');
    await compile(content); // throws on broken MDX
  });
}
