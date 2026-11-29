import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTutorReply, parseInline } from './tutorFormat';

test('paragraphs, lists, code blocks and headings become separate blocks', () => {
  const blocks = parseTutorReply('## What happened\nThe file is **private**.\n\n- Run `whoami`\n- Then `ls -l`\n\n```bash\nls -l\n```\n1. one\n2. two');
  assert.deepEqual(blocks.map((b) => b.kind), ['p', 'p', 'list', 'code', 'list']);
  assert.deepEqual(blocks[0], { kind: 'p', parts: [{ kind: 'bold', text: 'What happened' }] });
  assert.equal(blocks[3].kind === 'code' && blocks[3].text, 'ls -l');
  assert.equal(blocks[4].kind === 'list' && blocks[4].ordered, true);
});

test('inline code and bold are recognised; HTML stays plain text', () => {
  assert.deepEqual(parseInline('Use `ls -a` to see **hidden** files <b>x</b>'), [
    { kind: 'text', text: 'Use ' },
    { kind: 'code', text: 'ls -a' },
    { kind: 'text', text: ' to see ' },
    { kind: 'bold', text: 'hidden' },
    { kind: 'text', text: ' files <b>x</b>' },
  ]);
});

test('an unclosed code fence keeps the rest as code instead of losing it', () => {
  assert.deepEqual(parseTutorReply('Try:\n```\ncat notes.txt'), [
    { kind: 'p', parts: [{ kind: 'text', text: 'Try:' }] },
    { kind: 'code', text: 'cat notes.txt' },
  ]);
});
