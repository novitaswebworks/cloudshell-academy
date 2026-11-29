// Run with `npm run test:labs` (needs Docker and `npm run build-labs`).
// Proves each new lesson's checks in a throwaway lab: they fail before any work, fail on a typical
// wrong answer, and pass on a correct one. Runs the lesson's setup first, exactly like the app.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import matter from 'gray-matter';

const root = new URL('../src/content/courses', import.meta.url).pathname;
const sh = (c, cmd) => { try { execFileSync('docker', ['exec', '-w', '/workspace', c, 'bash', '-c', cmd], { stdio: 'pipe' }); return true; } catch { return false; } };
const write = (path, text) => `cat > /workspace/${path} <<'EOF_X'\n${text}\nEOF_X`;

// For each lesson: a wrong attempt and a correct one (shell that writes the student's files)
const cases = {
  'python-foundations/module-1/lesson-1.mdx': {
    wrong: write('hello.py', 'print("hello world")'),
    right: 'python3 --version >> /workspace/.lab_history_cmd; ' + write('hello.py', 'print("Hello, World!")'),
  },
  'python-foundations/module-1/lesson-2.mdx': {
    wrong: write('greet.py', 'name = "Ada"\nage = 36\nprint(f"Hello {name}! You are {age} years old.")'),
    right: write('greet.py', 'name = "Ada"\nage = 36\nprint(f"Hello, {name}! You are {age} years old.")\nprint(f"Next year you will be {age + 1}.")'),
  },
  'python-foundations/module-2/lesson-1.mdx': {
    // off by one at the boundaries: > instead of >=
    wrong: write('grade.py', 's = int(input())\nif s > 90:\n    print("A")\nelif s > 80:\n    print("B")\nelif s > 70:\n    print("C")\nelse:\n    print("F")'),
    right: write('grade.py', 's = int(input())\nif s >= 90:\n    print("A")\nelif s >= 80:\n    print("B")\nelif s >= 70:\n    print("C")\nelse:\n    print("F")'),
  },
  'python-foundations/module-2/lesson-2.mdx': {
    wrong: write('countdown.py', 'for i in range(5, 0, -1):\n    print(i)') + '\n' + write('table.py', 'for i in range(1, 11):\n    print(f"7 x {i} = {7 * i}")'),
    right: write('countdown.py', 'for i in range(5, 0, -1):\n    print(i)\nprint("Liftoff!")') + '\n' + write('table.py', 'n = int(input())\nfor i in range(1, 11):\n    print(f"{n} x {i} = {n * i}")'),
  },
  'python-foundations/module-3/lesson-1.mdx': {
    // prints instead of returning
    wrong: write('temperature.py', 'def c_to_f(c):\n    print(c * 9 / 5 + 32)\n\ndef f_to_c(f):\n    print((f - 32) * 5 / 9)'),
    right: write('temperature.py', 'def c_to_f(c):\n    return c * 9 / 5 + 32\n\ndef f_to_c(f):\n    return (f - 32) * 5 / 9'),
  },
  'python-foundations/module-3/lesson-2.mdx': {
    // hard-coded numbers and not sorted
    wrong: write('count.py', 'print("lines: 10")\nprint("banana: 3")\nprint("apple: 4")'),
    right: write('count.py', 'with open("fruit.txt") as f:\n    lines = f.read().splitlines()\nprint(f"lines: {len(lines)}")\ncounts = {}\nfor x in lines:\n    counts[x] = counts.get(x, 0) + 1\nfor k in sorted(counts):\n    print(f"{k}: {counts[k]}")'),
  },
  'sql-sqlite/module-1/lesson-1.mdx': {
    wrong: write('q1.sql', 'SELECT city, name FROM customers;'),
    right: write('q1.sql', 'SELECT name, city FROM customers;'),
  },
  'sql-sqlite/module-1/lesson-2.mdx': {
    wrong: write('q2.sql', "SELECT name FROM customers WHERE city = 'Pune';") + '\n' + write('q3.sql', 'SELECT product, amount FROM orders WHERE amount > 2000 ORDER BY amount;'),
    right: write('q2.sql', "SELECT name\nFROM customers\nWHERE city = 'Pune'\nORDER BY name ASC;") + '\n' + write('q3.sql', 'SELECT product, amount FROM orders WHERE amount > 2000 ORDER BY amount DESC;'),
  },
  'sql-sqlite/module-2/lesson-1.mdx': {
    wrong: write('q4.sql', 'SELECT city, COUNT(*) FROM customers;') + '\n' + write('q5.sql', 'SELECT product, SUM(amount) FROM orders GROUP BY product;'),
    right: write('q4.sql', 'SELECT city, COUNT(id) FROM customers GROUP BY city ORDER BY city;') + '\n' + write('q5.sql', 'SELECT product, SUM(amount) AS total FROM orders GROUP BY product ORDER BY total DESC;'),
  },
  'sql-sqlite/module-2/lesson-2.mdx': {
    // plain JOIN drops Tom Becker; COUNT(*) gives him 1
    wrong: write('q6.sql', 'SELECT c.name, o.product FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.id;') + '\n' + write('q7.sql', 'SELECT c.name, COUNT(*) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY c.name;'),
    right: write('q6.sql', 'SELECT c.name, o.product, o.amount FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.id;') + '\n' + write('q7.sql', 'SELECT c.name, COUNT(o.id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY c.name;'),
  },
  'sql-sqlite/module-3/lesson-1.mdx': {
    // UPDATE without WHERE moves everyone to Manchester
    wrong: `sqlite3 practice.db "INSERT INTO customers (name, city, joined) VALUES ('Neha Joshi', 'Nagpur', '2024-10-02'); UPDATE customers SET city = 'Manchester';"`,
    right: `rm -f practice.db && cp shop.db practice.db && sqlite3 practice.db "INSERT INTO customers (name, city, joined) VALUES ('Neha Joshi', 'Nagpur', '2024-10-01'); UPDATE customers SET city = 'Manchester' WHERE name = 'Liam Carter'; DELETE FROM customers WHERE name = 'Tom Becker';"`,
  },
};

const caps = ['CHOWN', 'DAC_OVERRIDE', 'FOWNER', 'FSETID', 'SETUID', 'SETGID', 'KILL', 'AUDIT_WRITE', 'NET_BIND_SERVICE'].flatMap((c) => ['--cap-add', c]);
let problems = 0;
for (const [file, attempt] of Object.entries(cases)) {
  const { data } = matter(fs.readFileSync(`${root}/${file}`, 'utf8'));
  const c = execFileSync('docker', ['run', '-d', '--rm', '--network', 'none', '--memory', '256m', '--pids-limit', '50', '--cap-drop', 'ALL', ...caps, '--security-opt', 'no-new-privileges', '-w', '/workspace', 'cloudshell-lab:1', 'sleep', '300']).toString().trim();
  try {
    if (data.setup && !sh(c, data.setup)) { console.log(`${file}: SETUP FAILED`); problems++; continue; }
    // ranCommand steps are proven elsewhere (history tests); here simulate the student having run them
    const ran = data.steps.filter((s) => s.ranCommand).map((s) => s.ranCommand);
    if (ran.length) sh(c, `printf '%s\\n' ${ran.map((r) => `'${r.replace(/'/g, `'\\''`)}'`).join(' ')} > /workspace/.lab_history`);
    const checks = data.steps.filter((s) => s.validationCommand);
    const row = (label) => checks.map((s) => (sh(c, s.validationCommand) ? 'pass' : 'fail'));
    const before = row();
    sh(c, attempt.wrong);
    const wrong = row();
    sh(c, attempt.right);
    const right = row();
    const ok = before.every((r) => r === 'fail') && wrong.some((r) => r === 'fail') && right.every((r) => r === 'pass');
    if (!ok) problems++;
    console.log(`${ok ? 'OK  ' : 'BAD '} ${file.padEnd(42)} before=[${before}] wrong=[${wrong}] right=[${right}]`);
  } finally {
    execFileSync('docker', ['rm', '-f', c], { stdio: 'pipe' });
  }
}
console.log(problems ? `${problems} lesson(s) need attention` : 'every check behaves correctly');
process.exitCode = problems ? 1 : 0;
