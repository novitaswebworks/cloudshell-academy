import crypto from 'crypto';
import { Sandboxes, pat, type Sandbox } from '@docker/sandboxes';
import { prisma } from './prisma';
import { HISTORY_ENV } from './lessons';
import { LAB_TAG } from './labImage';
import type { LabBackend, SessionConfig } from './orchestrator';

// Labs on Docker Cloud Sandboxes (LAB_BACKEND=cloud): one small VM per student per course, created on demand.
// It stops itself after LAB_IDLE_MINUTES (nothing is billed while stopped) and resumes on the next request,
// with /workspace kept. The mapping student+course -> sandbox lives in the CloudLab table.

const IDLE_MS = Number(process.env.LAB_IDLE_MINUTES ?? 20) * 60_000;
export const LAB_ENV = Object.fromEntries(HISTORY_ENV.map((kv) => [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)]));

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

// Our lab image is published to Docker Hub as <docker-id>/cloudshell-lab:<tag>; LAB_CLOUD_IMAGE overrides it
// The Docker course gets our image with a Docker engine instead of docker:dind (bash, history, the same tools).
function cloudImage(localImage: string) {
  if (localImage.startsWith('docker:')) return `${process.env.DOCKER_SANDBOX_USER}/cloudshell-lab-docker:${LAB_TAG}`;
  if (process.env.LAB_CLOUD_IMAGE) return process.env.LAB_CLOUD_IMAGE;
  if (localImage.startsWith('cloudshell-lab:')) return `${process.env.DOCKER_SANDBOX_USER}/${localImage}`;
  return localImage;
}

// What a lab runs in the background, saved as a sandbox label so a resumed lab can restart it
type Service = 'aws' | 'docker';
const servicesFor = (config: SessionConfig): Service[] =>
  config.image.startsWith('docker:') ? ['docker'] : config.envType === 'aws' ? ['aws'] : [];

// Same settings as the local LocalStack labs, so lessons and checks are identical
export const AWS_ENV = {
  AWS_ACCESS_KEY_ID: 'test',
  AWS_SECRET_ACCESS_KEY: 'test',
  AWS_DEFAULT_REGION: 'us-east-1',
  AWS_PAGER: '',
  AWS_ENDPOINT_URL: 'http://localstack:4566',
};

const SERVICE_START: Record<Service, string> = {
  // moto, a mock AWS, as "localstack"; account 000000000000 like LocalStack, which the lessons' ARNs use
  aws: `grep -q ' localstack$' /etc/hosts || echo '127.0.0.1 localstack' >> /etc/hosts
# "already running?" asks the port: pgrep -f would match this very command line and never start it
curl -sf -o /dev/null http://127.0.0.1:4566/moto-api/ || MOTO_ACCOUNT_ID=000000000000 exec moto_server -H 127.0.0.1 -p 4566 >/var/log/moto.log 2>&1`,
  docker: 'pgrep -x dockerd >/dev/null || exec dockerd >/var/log/dockerd.log 2>&1',
};
const SERVICE_READY: Record<Service, string> = {
  aws: 'curl -sf -o /dev/null http://127.0.0.1:4566/moto-api/',
  docker: 'docker info >/dev/null 2>&1',
};

/** Starts the lab's background services if they are not running, and waits (up to ~30s) until they answer. */
async function ensureServices(sbx: Sandbox, services: Service[]) {
  if (!services.length) return;
  for (const s of services) await sbx.processes.start({ args: ['/bin/bash', '-c', SERVICE_START[s]] });
  const ready = services.map((s) => SERVICE_READY[s]).join(' && ');
  const r = await sbx.processes.run({ args: ['/bin/bash', '-c', `for i in $(seq 60); do ${ready} && exit 0; sleep 0.5; done; exit 1`] }, { timeoutMs: 40_000 });
  if (r.exitCode !== 0) console.error(`Lab services ${services.join(',')} did not start in ${sbx.name}`);
}

const labelServices = (sbx: Sandbox) => (sbx.core?.labels?.services ?? '').split(',').filter(Boolean) as Service[];

/** Environment for commands and the terminal shell in this lab (the AWS settings for AWS labs). */
export const labEnv = (sbx: Sandbox): Record<string, string> => ({ ...LAB_ENV, ...(labelServices(sbx).includes('aws') ? AWS_ENV : {}) });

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
  if (/running/i.test(sbx.status)) return sbx;
  if (/stopping/i.test(sbx.status)) sbx = await sbx.waitUntilStopped({ timeoutMs: 120_000 });
  if (!/running/i.test(sbx.status)) sbx = (await sbx.start()) ?? sbx;
  sbx = await sbx.waitUntilRunning({ timeoutMs: 180_000 });
  // A stop ended every process: bring the mock AWS or Docker engine back before the student uses it
  await ensureServices(sbx, labelServices(sbx));
  return sbx;
}

export class CloudLabs implements LabBackend {
  private async createSandbox(config: SessionConfig): Promise<Sandbox> {
    const accepted = await sandboxes().create({
      imageRef: cloudImage(config.image),
      displayName: config.sessionId.slice(0, 63),
      // micro is 1 vCPU / 2 GiB (enough for the mock AWS and Terraform); the Docker course gets small, 2 vCPU / 4 GiB
      resources: servicesFor(config).includes('docker') || (config.memoryMb ?? 256) > 2048 ? 'small' : 'micro',
      labels: { app: 'cloudshell', services: servicesFor(config).join(',') },
      environment: { ...LAB_ENV, ...(config.envType === 'aws' ? AWS_ENV : {}) },
      lifecycle: { timeoutMs: IDLE_MS, onTimeout: 'stop', autoResume: true },
      ...(config.internet ? {} : { network: { policies: [{ mode: 'denyAll' as const }] } }),
    });
    const sbx = await accepted.waitUntilRunning({ timeoutMs: 180_000 });
    // Images other than our lab image may not have the working directory the lessons use
    await sbx.processes.run({ args: ['mkdir', '-p', '/workspace'] });
    await ensureServices(sbx, servicesFor(config));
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
      const r = await sbx.processes.run({ args: cmd, workingDir: '/workspace', env: labEnv(sbx) }, { timeoutMs });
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

/** One running lab per student: stop their labs for other courses (files stay; they resume on return). */
export async function stopOtherLabs(userId: string, keepSessionId: string) {
  const rows = await prisma.cloudLab.findMany({ where: { sessionId: { startsWith: `${userId}-`, not: keepSessionId } } });
  await Promise.all(rows.map(async (row) => {
    const sbx = await sandboxes().get(row.sandboxName).catch(() => undefined);
    if (sbx && /running/i.test(sbx.status)) await sbx.stop().catch(() => {});
  }));
}

/** Deletes labs nobody has opened for `days` days, freeing Docker's stored-sandbox quota. Progress is kept. */
export async function deleteIdleLabs(days: number) {
  const rows = await prisma.cloudLab.findMany({ where: { updatedAt: { lt: new Date(Date.now() - days * 86_400_000) } } });
  let deleted = 0;
  for (const row of rows) {
    try {
      let sbx = await sandboxes().get(row.sandboxName);
      if (/stopping/i.test(sbx.status)) sbx = await sbx.waitUntilStopped({ timeoutMs: 120_000 });
      await sbx.delete();
    } catch (e) {
      if (!isNotFound(e)) { console.error('Could not delete lab', row.sandboxName, (e as Error)?.message); continue; }
    }
    await prisma.cloudLab.delete({ where: { sessionId: row.sessionId } });
    deleted++;
  }
  return { deleted, checked: rows.length };
}

/** True when Docker refused because the account is at its sandbox limit. */
export function isCapacityError(e: unknown) {
  return /quota|limit|exhausted|too many|capacity/i.test(String((e as Error)?.message ?? e));
}
