import 'dotenv/config'; // the gateway is its own process; Next.js loads .env only for itself
import { WebSocketServer, type WebSocket } from 'ws';
import crypto from 'crypto';
import { StringDecoder } from 'string_decoder';
import Docker from 'dockerode';
import { orchestrator, labShell } from '../src/lib/orchestrator';
import { LAB_ENV, keepAlive, runningSandbox, verifyTerminalToken } from '../src/lib/cloudLabs';

const PORT = Number(process.env.GATEWAY_PORT ?? 3005);
const CLOUD = process.env.LAB_BACKEND === 'cloud';
const wss = new WebSocketServer({ port: PORT });
const docker = new Docker();

// Track last activity for each container to handle 20-minute idle timeout
const activityMap = new Map<string, number>();
const SESSION_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

console.log(`Terminal Gateway running on ws://localhost:${PORT} (${CLOUD ? 'Docker Cloud Sandboxes' : 'local Docker'})`);

// Background cleanup job: Runs every minute.
// Asks Docker for every terminal container (not just ones seen since this gateway started),
// so a gateway restart can't leak containers; stopSession also removes LocalStack + the network.
// Cloud labs need none of this: each sandbox stops itself when idle.
if (!CLOUD) setInterval(async () => {
  const now = Date.now();
  try {
    const containers = await docker.listContainers({ filters: { label: ['role=terminal'] } });
    for (const c of containers) {
      const lastActive = activityMap.get(c.Id) ?? c.Created * 1000;
      if (now - lastActive > SESSION_TIMEOUT_MS) {
        console.log(`Destroying idle container: ${c.Id}`);
        await orchestrator.stopSession(c.Id);
        activityMap.delete(c.Id);
      }
    }
  } catch (e) {
    console.error('Idle cleanup failed:', e);
  }
}, 60 * 1000);

type Input = { resize: { cols: number; rows: number } } | { keepAlive: true } | { data: string };

// Browser -> lab messages: plain text is keystrokes, "" is the keep-alive, NUL + JSON is the terminal size
function parseInput(raw: string): Input | null {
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

wss.on('connection', async (ws, req) => {
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const containerId = url.searchParams.get('containerId');

  let token = req.headers['sec-websocket-protocol'];
  if (Array.isArray(token)) token = token[0];
  if (token) token = token.split(',')[0].trim();

  if (!containerId || !token) {
    ws.close(1008, 'Container ID and Token required');
    return;
  }

  // Messages that arrive while the lab is still connecting (the terminal size, early keystrokes) are queued
  const early: Input[] = [];
  let handle = (input: Input) => { early.push(input); };
  ws.on('message', (message) => {
    const input = parseInput(message.toString());
    if (input) handle(input);
  });
  const ready = (handler: (input: Input) => void) => {
    handle = handler;
    early.splice(0).forEach(handler);
  };

  try {
    if (CLOUD) await connectCloud(ws, containerId, token, ready);
    else await connectDocker(ws, containerId, token, ready);
  } catch (err) {
    console.error('Terminal connection failed:', err);
    ws.close(1011, 'Internal Server Error');
  }
});

async function connectCloud(ws: WebSocket, sandboxName: string, token: string, ready: (h: (i: Input) => void) => void) {
  if (!(await verifyTerminalToken(sandboxName, token))) {
    console.warn(`Auth failed for sandbox ${sandboxName}`);
    ws.close(1008, 'Unauthorized');
    return;
  }

  const sbx = await runningSandbox(sandboxName);
  const proc = await sbx.processes.start({
    args: ['/bin/bash'],
    pty: { initialSize: { rows: 24, cols: 80 } },
    workingDir: '/workspace',
    env: { ...LAB_ENV, TERM: 'xterm-256color' },
  });
  const conn = await proc.connect();

  // Push the idle stop back while the student is active, at most once a minute
  let lastRenew = 0;
  const active = () => {
    if (Date.now() - lastRenew < 60_000) return;
    lastRenew = Date.now();
    keepAlive(sandboxName).catch((e) => console.error('keep-alive failed:', e?.message));
  };

  ready((input) => {
    active();
    if ('resize' in input) conn.resize(input.resize).catch(() => {});
    else if ('data' in input) conn.write(input.data).catch(() => {});
  });

  let browserLeft = false;
  ws.on('close', () => {
    browserLeft = true;
    conn.close().catch(() => {});
    proc.signal('SIGHUP').catch(() => {}); // end the shell; the lab keeps running until it is idle
  });

  const decoder = new StringDecoder('utf8');
  try {
    for await (const event of conn) {
      if (event.type === 'chunk' && event.data) {
        const text = decoder.write(Buffer.from(event.data));
        if (text && ws.readyState === ws.OPEN) ws.send(text);
      } else if (event.type === 'exited') {
        break;
      }
    }
  } catch (e) {
    // Closing the stream when the browser leaves ends this loop with an error; only report real failures
    if (!browserLeft) throw e;
  }
  ws.close();
}

async function connectDocker(ws: WebSocket, containerId: string, token: string, ready: (h: (i: Input) => void) => void) {
  const container = docker.getContainer(containerId);
  const inspect = await container.inspect();

  // Check if terminalToken matches
  const containerToken = inspect.Config.Labels['terminalToken'];
  if (!containerToken || containerToken !== token) {
    console.warn(`Auth failed for container ${containerId}: Token mismatch`);
    ws.close(1008, 'Unauthorized');
    return;
  }

  // Register or reset activity timer
  activityMap.set(containerId, Date.now());

  const shell = labShell(inspect.Config.Image);
  // The shell records its PID so it can be hung up when this connection closes; closing stdin alone
  // leaves a TTY shell running, and every page load would leak one until the lab hits its process limit.
  const pidFile = `/tmp/.lab-shell-${crypto.randomUUID()}`;

  const exec = await container.exec({
    AttachStdin: true,
    AttachStdout: true,
    AttachStderr: true,
    Tty: true,
    Cmd: ['/bin/sh', '-c', `echo $$ > ${pidFile}; exec ${shell}`],
  });
  // Tty: true here too, or Docker wraps the output in 8-byte frame headers that leak into the terminal
  // (their length byte is often a carriage return, which scrambles full-screen programs like nano)
  const stream = await exec.start({ hijack: true, stdin: true, Tty: true });

  const decoder = new StringDecoder('utf8');
  stream.on('data', (chunk: Buffer) => {
    // Output counts as activity too (e.g. a long-running build the student is watching)
    activityMap.set(containerId, Date.now());
    // Raw TTY output; decode as a stream so a UTF-8 character split across chunks is not mangled
    const text = decoder.write(chunk);
    if (text) ws.send(text);
  });

  ready((input) => {
    activityMap.set(containerId, Date.now());
    if ('resize' in input) exec.resize({ w: input.resize.cols, h: input.resize.rows }).catch(() => {});
    else if ('data' in input) stream.write(input.data);
  });

  ws.on('close', () => {
    stream.end();
    container
      .exec({ Cmd: ['/bin/sh', '-c', `kill -HUP "$(cat ${pidFile})" 2>/dev/null; rm -f ${pidFile}`] })
      .then((hangup) => hangup.start({}))
      .catch(() => {}); // the container may already be gone
  });

  stream.on('end', () => {
    ws.close();
  });
}
