import crypto from 'crypto';
import { Sandboxes, pat, type Sandbox } from '@docker/sandboxes';
import { prisma } from './prisma';
import { HISTORY_ENV } from './lessons';
import type { LabBackend, SessionConfig } from './orchestrator';

// Labs on Docker Cloud Sandboxes (LAB_BACKEND=cloud): one small VM per student per course, created on demand.
// It stops itself after LAB_IDLE_MINUTES (nothing is billed while stopped) and resumes on the next request,
// with /workspace kept. The mapping student+course -> sandbox lives in the CloudLab table.

const IDLE_MS = Number(process.env.LAB_IDLE_MINUTES ?? 20) * 60_000;
export const LAB_ENV = Object.fromEntries(HISTORY_ENV.map((kv) => [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)]));

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

// Our lab image is published to Docker Hub as <docker-id>/cloudshell-lab:<tag>; LAB_CLOUD_IMAGE overrides it
function cloudImage(localImage: string) {
  if (process.env.LAB_CLOUD_IMAGE) return process.env.LAB_CLOUD_IMAGE;
  if (localImage.startsWith('cloudshell-lab:')) return `${process.env.DOCKER_SANDBOX_USER}/${localImage}`;
  return localImage;
}

let client: Sandboxes | undefined;
function sandboxes() {
  if (!client) {
    const username = process.env.DOCKER_SANDBOX_USER;
    const personalAccessToken = process.env.DOCKER_SANDBOX_PAT;
    if (!username || !personalAccessToken) {
      throw new Error('LAB_BACKEND=cloud needs DOCKER_SANDBOX_USER and DOCKER_SANDBOX_PAT in the environment.');
    }
    client = new Sandboxes({ auth: pat({ username, personalAccessToken }) });
  }
  return client;
}

const isNotFound = (e: unknown) => /notFound|not found|404/i.test(String((e as Error)?.message ?? e));

/** The sandbox, running. Resumes it if stopped; waits out a stop that is still in progress. */
export async function runningSandbox(name: string): Promise<Sandbox> {
  let sbx = await sandboxes().get(name);
  if (/stopping/i.test(sbx.status)) sbx = await sbx.waitUntilStopped({ timeoutMs: 120_000 });
  if (!/running/i.test(sbx.status)) sbx = (await sbx.start()) ?? sbx;
  return sbx.waitUntilRunning({ timeoutMs: 180_000 });
}

export class CloudLabs implements LabBackend {
  private async createSandbox(config: SessionConfig): Promise<Sandbox> {
    const accepted = await sandboxes().create({
      imageRef: cloudImage(config.image),
      displayName: config.sessionId.slice(0, 63),
      // micro is 1 vCPU / 2 GiB; Terraform and LocalStack courses need more
      resources: (config.memoryMb ?? 256) > 2048 ? 'small' : 'micro',
      labels: { app: 'cloudshell' },
      environment: LAB_ENV,
      lifecycle: { timeoutMs: IDLE_MS, onTimeout: 'stop', autoResume: true },
      ...(config.internet ? {} : { network: { policies: [{ mode: 'denyAll' as const }] } }),
    });
    const sbx = await accepted.waitUntilRunning({ timeoutMs: 180_000 });
    // Images other than our lab image may not have the working directory the lessons use
    await sbx.processes.run({ args: ['mkdir', '-p', '/workspace'] });
    return sbx;
  }

  /** The student's sandbox for this course, running; created on first use or if it expired. */
  private async labFor(config: SessionConfig): Promise<Sandbox> {
    const row = await prisma.cloudLab.findUnique({ where: { sessionId: config.sessionId } });
    if (row) {
      try {
        return await runningSandbox(row.sandboxName);
      } catch (e) {
        if (!isNotFound(e)) throw e;
        await prisma.cloudLab.delete({ where: { sessionId: config.sessionId } }); // deleted or expired: start fresh
      }
    }
    const sbx = await this.createSandbox(config);
    await prisma.cloudLab.create({ data: { sessionId: config.sessionId, sandboxName: sbx.name, terminalTokenHash: '' } });
    return sbx;
  }

  async startSession(config: SessionConfig) {
    const sbx = await this.labFor(config);
    const terminalToken = crypto.randomBytes(32).toString('hex');
    await prisma.cloudLab.update({ where: { sessionId: config.sessionId }, data: { terminalTokenHash: hashToken(terminalToken) } });
    return { containerId: sbx.name, terminalToken };
  }

  async ensureLab(config: SessionConfig) {
    return (await this.labFor(config)).name;
  }

  async resetSession(sessionId: string) {
    const row = await prisma.cloudLab.findUnique({ where: { sessionId } });
    if (!row) return;
    // Stopping ends every running process; the next start resumes with /workspace intact
    const sbx = await sandboxes().get(row.sandboxName).catch(() => undefined);
    if (sbx && /running/i.test(sbx.status)) await sbx.stop().then((s) => s?.waitUntilStopped({ timeoutMs: 120_000 }));
  }

  async stopSession(containerId: string) {
    const sbx = await sandboxes().get(containerId).catch(() => undefined);
    if (sbx && /running/i.test(sbx.status)) await sbx.stop();
  }

  async execCommand(containerId: string, cmd: string[], timeoutMs = 15000) {
    const sbx = await runningSandbox(containerId);
    try {
      const r = await sbx.processes.run({ args: cmd, workingDir: '/workspace', env: LAB_ENV }, { timeoutMs });
      return { output: `${r.stdout ?? ''}${r.stderr ?? ''}`, exitCode: r.exitCode ?? 1 };
    } catch (e) {
      if (/timeout|deadline|aborted/i.test(String((e as Error)?.message ?? e))) return { output: '', exitCode: 124, timedOut: true };
      throw e;
    }
  }
}

/** True when the token was issued for this sandbox by startSession (constant-time compare). */
export async function verifyTerminalToken(sandboxName: string, token: string) {
  const row = await prisma.cloudLab.findUnique({ where: { sandboxName } });
  if (!row?.terminalTokenHash) return false;
  const a = Buffer.from(row.terminalTokenHash, 'hex');
  const b = Buffer.from(hashToken(token), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Pushes the idle stop back while a student is active. */
export async function keepAlive(sandboxName: string) {
  const sbx = await sandboxes().get(sandboxName);
  await sbx.renewTimeout({ timeoutMs: IDLE_MS });
}
