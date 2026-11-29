// The fake filesystem and commands behind the homepage's playable lesson 1.

export type Line = { kind: 'in' | 'out' | 'note'; text: string };

const FILES = ['blackbox.secret', 'briefing.txt', 'logs'];
export const LONG_LISTING = [
  'total 12',
  '-rw------- 1 agent agent  512 Nov 29 09:14 blackbox.secret',
  '-rw-r--r-- 1 agent agent  231 Nov 29 09:02 briefing.txt',
  'drwxr-xr-x 2 agent agent 4096 Nov 29 09:02 logs',
];

export const STEPS = [
  { id: 'check-files', title: 'Infiltrate the directory', check: 'true' },
  { id: 'find-secret', title: 'Locate the encrypted blackbox', check: 'ls -l | grep secret' },
];

export function run(input: string): { output: string[]; passes?: string[] } {
  const [cmd, ...args] = input.trim().split(/\s+/);
  const arg = args.join(' ');
  switch (cmd) {
    case '':
      return { output: [] };
    case 'ls':
      if (/-\w*l/.test(arg)) return { output: LONG_LISTING, passes: ['check-files', 'find-secret'] };
      return { output: [FILES.join('  ')], passes: ['check-files'] };
    case 'pwd':
      return { output: ['/home/agent/cloudcorp'] };
    case 'whoami':
      return { output: ['agent'] };
    case 'cat':
      if (arg === 'briefing.txt') return { output: ['Something in this folder is hiding its size and owner.', 'A plain ls will not show you enough. Look closer.'] };
      if (arg === 'blackbox.secret') return { output: ['cat: blackbox.secret: Permission denied'] };
      if (!arg) return { output: ['cat: missing file name'] };
      return { output: [`cat: ${arg}: No such file or directory`] };
    case 'cd':
      return { output: arg && arg !== 'logs' && arg !== '..' && arg !== '~' ? [`cd: ${arg}: No such file or directory`] : [] };
    case 'help':
      return { output: ['Try: ls, ls -l, cat briefing.txt, pwd, whoami, clear'] };
    default:
      return { output: [`bash: ${cmd}: command not found`] };
  }
}
