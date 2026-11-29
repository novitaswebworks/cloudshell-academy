import { StringDecoder } from 'string_decoder';
import type { WebSocket } from 'ws';
import type { Process } from '@docker/sandboxes';
import { prisma } from './prisma';
import { keepAlive, labEnv, runningSandbox, verifyTerminalToken } from './cloudLabs';

// Connects a browser terminal (a WebSocket) to a cloud lab's shell. Used by the self-hosted gateway and by the
// /terminal route on Vercel, where connections end at the function's time limit: so each lab keeps ONE shell,
// and a new connection re-attaches to it rather than starting another. Nothing running in it is lost.

export type Input = { resize: { cols: number; rows: number } } | { keepAlive: true } | { data: string };

// Browser -> lab messages: plain text is keystrokes, "" is the keep-alive, NUL + JSON is the terminal size
export function parseInput(raw: string): Input | null {
  if (raw === '') return { keepAlive: true };
  if (!raw.startsWith('\u0000')) return { data: raw };
  try {
    const { cols, rows } = JSON.parse(raw.slice(1));
    if (Number.isInteger(cols) && Number.isInteger(rows) && cols > 0 && rows > 0 && cols <= 500 && rows <= 300) return { resize: { cols, rows } };
  } catch {
    // a malformed control message is dropped rather than typed into the shell
  }
  return null;
}

async function labShell(sandboxName: string): Promise<{ proc: Process; reattached: boolean }> {
  const sbx = await runningSandbox(sandboxName);
  const row = await prisma.cloudLab.findUnique({ where: { sandboxName } });
  if (row?.shellProcess) {
    const existing = await sbx.processes.get(row.shellProcess).catch(() => undefined);
    if (existing && /running/i.test(String(existing.state ?? existing.status))) return { proc: existing, reattached: true };
  }
  const proc = await sbx.processes.start({
    args: ['/bin/bash'],
    pty: { initialSize: { rows: 24, cols: 80 } },
    workingDir: '/workspace',
    env: { ...labEnv(sbx), TERM: 'xterm-256color' },
  });
  await prisma.cloudLab.update({ where: { sandboxName }, data: { shellProcess: proc.name } });
  return { proc, reattached: false };
}

export async function attachCloudTerminal(ws: WebSocket, sandboxName: string, token: string) {
  // Queue what the browser sends (its terminal size first) until the shell is ready
  const early: Input[] = [];
  let handle = (input: Input) => { early.push(input); };
  ws.on('message', (message) => {
    const input = parseInput(message.toString());
    if (input) handle(input);
  });
  let browserLeft = false;
  ws.on('close', () => { browserLeft = true; });

  if (!(await verifyTerminalToken(sandboxName, token))) {
    ws.close(1008, 'Unauthorized');
    return;
  }

  const { proc, reattached } = await labShell(sandboxName);
  // A new shell: all of its output from the start, so its first prompt is never missed.
  // A re-attach: only output produced from now on, since the browser still shows what came before.
  const conn = await proc.connect({ resumeFrom: reattached && proc.lastStreamSequence != null ? proc.lastStreamSequence : 0 });
  if (browserLeft) {
    await conn.close().catch(() => {});
    return;
  }
  // Leaving detaches only; the shell keeps running so the next connection can pick it up
  ws.on('close', () => { conn.close().catch(() => {}); });

  // Push the lab's idle stop back while the student is active, at most once a minute
  let lastRenew = 0;
  handle = (input) => {
    if (Date.now() - lastRenew > 60_000) {
      lastRenew = Date.now();
      keepAlive(sandboxName).catch((e) => console.error('keep-alive failed:', e?.message));
    }
    if ('resize' in input) conn.resize(input.resize).catch(() => {});
    else if ('data' in input) conn.write(input.data).catch(() => {});
  };
  early.splice(0).forEach(handle);

  const decoder = new StringDecoder('utf8');
  try {
    for await (const event of conn) {
      if (event.type === 'chunk' && event.data) {
        const text = decoder.write(Buffer.from(event.data));
        if (text && ws.readyState === ws.OPEN) ws.send(text);
      } else if (event.type === 'exited') {
        // The student typed `exit`: forget this shell so the next connection starts a fresh one
        await prisma.cloudLab.update({ where: { sandboxName }, data: { shellProcess: null } }).catch(() => {});
        break;
      }
    }
  } catch (e) {
    // Closing the stream when the browser leaves ends this loop with an error; only report real failures
    if (!browserLeft) throw e;
  }
  if (ws.readyState === ws.OPEN) ws.close();
}
