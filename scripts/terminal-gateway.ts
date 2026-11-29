import 'dotenv/config'; // the gateway is its own process; Next.js loads .env only for itself
import { WebSocketServer, type WebSocket } from 'ws';
import crypto from 'crypto';
import { StringDecoder } from 'string_decoder';
import Docker from 'dockerode';
import { orchestrator, labShell } from '../src/lib/orchestrator';
import { attachCloudTerminal, parseInput, type Input } from '../src/lib/cloudTerminal';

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

  if (CLOUD) {
    attachCloudTerminal(ws, containerId, token).catch((err) => {
      console.error('Terminal connection failed:', err);
      if (ws.readyState === ws.OPEN) ws.close(1011, 'Internal Server Error');
    });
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
    await connectDocker(ws, containerId, token, ready);
  } catch (err) {
    console.error('Terminal connection failed:', err);
    ws.close(1011, 'Internal Server Error');
  }
});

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
