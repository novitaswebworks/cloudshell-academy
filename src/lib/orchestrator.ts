import Docker from 'dockerode';
import crypto from 'crypto';
import { HISTORY_ENV } from './lessons';
import { CloudLabs } from './cloudLabs';

export interface SessionConfig {
  sessionId: string;
  userId: string;
  image: string;
  envType?: 'standard' | 'aws';
  internet?: boolean;
  memoryMb?: number;
}

// Built from labs/Dockerfile with `npm run build-labs`: every tool the lessons call, in one image
// Bump the tag whenever labs/Dockerfile changes: cloud machines cache by tag, so a reused tag can serve an old build
export const LAB_IMAGE = 'cloudshell-lab:2';

// Courses whose lessons download things (curl, apt, docker pull, terraform init) get outbound internet.
// Git and GitHub Actions work offline (their "GitHub" remote is local). LAB_INTERNET=false locks every lab down.
const INTERNET_COURSES = new Set(['linux-basics', 'bash-scripting-pro', 'docker-fundamentals', 'aws-cloud-practitioner', 'terraform-mastery']);

// Single source of truth so starting a lab and checking a step always use the same container setup
export function labForCourse(courseSlug: string): { image: string; envType: 'standard' | 'aws'; internet: boolean; memoryMb: number } {
  return {
    // Terraform's AWS provider is a ~700 MB binary: at 256 MB the lab thrashes and `terraform plan` stalls for minutes
    memoryMb: courseSlug === 'terraform-mastery' ? 1536 : 256,
    image: courseSlug === 'docker-fundamentals' ? 'docker:dind' : LAB_IMAGE,
    envType: courseSlug === 'aws-cloud-practitioner' || courseSlug === 'terraform-mastery' ? 'aws' : 'standard',
    internet: process.env.LAB_INTERNET !== 'false' && INTERNET_COURSES.has(courseSlug),
  };
}

// bash where the image has it; the Alpine-based docker:dind only has busybox sh
export function labShell(image: string) {
  return image.includes('alpine') || image.startsWith('docker:') ? '/bin/sh' : '/bin/bash';
}


// Docker's default capabilities minus the risky ones (MKNOD, NET_RAW, SETPCAP, SETFCAP, SYS_CHROOT):
// enough for useradd, su, chown and chmod lessons, nothing that reaches the host
const LAB_CAPS = ['CHOWN', 'DAC_OVERRIDE', 'FOWNER', 'FSETID', 'SETUID', 'SETGID', 'KILL', 'AUDIT_WRITE', 'NET_BIND_SERVICE'];

// What the app needs from wherever labs run: local Docker (default) or Docker Cloud Sandboxes (LAB_BACKEND=cloud)
export interface LabBackend {
  /** Starts or resumes the student's lab and issues a token for one terminal connection. */
  startSession(config: SessionConfig): Promise<{ containerId: string; terminalToken: string }>;
  /** Starts or resumes the lab without issuing a terminal token (used by step checks). */
  ensureLab(config: SessionConfig): Promise<string>;
  /** "Restart lab": stops what is running; files in /workspace are kept. */
  resetSession(sessionId: string): Promise<void>;
  stopSession(containerId: string): Promise<void>;
  execCommand(containerId: string, cmd: string[], timeoutMs?: number): Promise<{ output: string; exitCode: number; timedOut?: boolean }>;
}

export class DockerOrchestrator implements LabBackend {
  public docker: Docker;

  constructor() {
    this.docker = new Docker();
  }

  async ensureImage(imageName: string): Promise<void> {
    const images = await this.docker.listImages({
      filters: { reference: [imageName] },
    });

    if (images.length === 0 && imageName === LAB_IMAGE) {
      throw new Error('The lab image is not built yet. Run `npm run build-labs` on the lab server.');
    }

    if (images.length === 0) {
      console.log(`Image ${imageName} not found. Pulling...`);
      const stream = await this.docker.pull(imageName);
      await new Promise((resolve, reject) => {
        this.docker.modem.followProgress(stream, (err, res) => {
          if (err) reject(err);
          else resolve(res);
        });
      });
      console.log(`Image ${imageName} pulled successfully.`);
    }
  }

  async startSession(config: SessionConfig): Promise<{ containerId: string; terminalToken: string }> {
    // Docker-in-Docker needs a container runtime that isolates a nested dockerd without --privileged.
    // Fail with a clear message instead of starting a lab where every docker command errors.
    const isDind = config.image.startsWith('docker:') && config.image.includes('dind');
    const dindRuntime = process.env.LAB_DIND_RUNTIME;
    if (isDind && !dindRuntime) {
      throw new Error('The Docker course needs the Sysbox runtime on the lab server. Install Sysbox and set LAB_DIND_RUNTIME=sysbox-runc.');
    }
    // "privileged" is for trying the Docker course on your own machine (Docker Desktop has no Sysbox).
    // A privileged container can take over its host, so it is refused in production.
    const dindPrivileged = isDind && dindRuntime === 'privileged';
    if (dindPrivileged && process.env.NODE_ENV === 'production') {
      throw new Error('LAB_DIND_RUNTIME=privileged is for local development only. Use sysbox-runc in production.');
    }

    // Ensure image exists
    await this.ensureImage(config.image);

    const terminalToken = crypto.randomBytes(32).toString('hex');
    let networkMode = config.internet ? 'bridge' : 'none';
    let env: string[] = [...HISTORY_ENV];
    // Replace underscores with hyphens for DNS compliance
    const safeSessionId = config.sessionId.replace(/_/g, '-');
    const lsContainerName = `ls-${safeSessionId}`;
    const netName = `net-${safeSessionId}`;
    const volName = `vol-${safeSessionId}`;

    // Ensure volume exists for persistence
    try {
      await this.docker.createVolume({ Name: volName });
    } catch (e) {
      // ignore if it already exists
    }

    if (config.envType === 'aws') {
      networkMode = netName;
      env = [
        ...env,
        'AWS_ACCESS_KEY_ID=test',
        'AWS_SECRET_ACCESS_KEY=test',
        'AWS_DEFAULT_REGION=us-east-1',
        // AWS CLI v2 pipes long output into less, which traps beginners in a pager
        'AWS_PAGER=',
        // LocalStack answers on the session network under the fixed name "localstack" (lessons use it)
        'AWS_ENDPOINT_URL=http://localstack:4566',
      ];

      // Ensure localstack image exists
      await this.ensureImage('localstack/localstack:3.3.0');

      // Create network if not exists
      try {
        await this.docker.createNetwork({ Name: netName });
      } catch (e) {
        // ignore if it already exists
      }

      // Check if localstack is running
      const lsExisting = await this.docker.listContainers({
        all: true,
        filters: { name: [lsContainerName] },
      });

      if (lsExisting.length === 0) {
        const lsContainer = await this.docker.createContainer({
          Image: 'localstack/localstack:3.3.0',
          name: lsContainerName,
          HostConfig: {
            NetworkMode: netName,
            AutoRemove: true,
            Memory: 1024 * 1024 * 1024, // LocalStack sat at ~480 MB after the AWS course; 512 MB risked an OOM kill
            NanoCpus: 1000000000, // 1 CPU core limit
          },
          NetworkingConfig: {
            EndpointsConfig: { [netName]: { Aliases: ['localstack'] } },
          },
          Labels: {
            sessionId: config.sessionId,
            role: 'localstack'
          }
        });
        await lsContainer.start();
      } else if (lsExisting[0].State !== 'running') {
        const lsContainer = this.docker.getContainer(lsExisting[0].Id);
        await lsContainer.start();
      }
    }

    // Check if terminal container already exists for this session
    const existing = await this.docker.listContainers({
      all: true,
      filters: { label: [`sessionId=${config.sessionId}`, 'role=terminal'] },
    });

    if (existing.length > 0) {
      const container = this.docker.getContainer(existing[0].Id);
      if (existing[0].State !== 'running') {
        await container.start();
      }
      return { containerId: existing[0].Id, terminalToken: existing[0].Labels['terminalToken'] || terminalToken };
    }


    const containerOptions: Docker.ContainerCreateOptions & { HostConfig: Docker.HostConfig } = {
      Image: config.image,
      Tty: true,
      OpenStdin: true,
      Env: env,
      WorkingDir: '/workspace',
      HostConfig: {
        AutoRemove: true,
        Memory: (config.memoryMb ?? 256) * 1024 * 1024,
        NanoCpus: 1000000000,      // 1 CPU core limit
        PidsLimit: 50,             // Prevent fork bombs
        NetworkMode: networkMode,
        SecurityOpt: ['no-new-privileges'],
        CapDrop: ['ALL'],          // Drop all root capabilities, then add back the safe ones below
        CapAdd: LAB_CAPS,
        Binds: [`${volName}:/workspace`],
      },
      Labels: {
        sessionId: config.sessionId,
        userId: config.userId,
        terminalToken: terminalToken,
        role: 'terminal',
      },
    };

    if (isDind) {
      // Sysbox isolates the nested dockerd, so it gets default capabilities, a network to pull images,
      // and room for its own containers. The image's default command starts dockerd; shells come in via exec.
      const hostConfig = { ...containerOptions.HostConfig };
      delete hostConfig.CapDrop;
      delete hostConfig.CapAdd;
      containerOptions.HostConfig = {
        ...hostConfig,
        ...(dindPrivileged ? { Privileged: true } : { Runtime: dindRuntime }),
        NetworkMode: 'bridge',
        Memory: 1024 * 1024 * 1024,
        PidsLimit: 512,
      };
    } else {
      containerOptions.Entrypoint = [labShell(config.image)];
    }

    const container = await this.docker.createContainer(containerOptions);

    await container.start();
    return { containerId: container.id, terminalToken };
  }

  async ensureLab(config: SessionConfig): Promise<string> {
    return (await this.startSession(config)).containerId;
  }

  async resetSession(sessionId: string): Promise<void> {
    const existing = await this.docker.listContainers({ all: true, filters: { label: [`sessionId=${sessionId}`] } });
    for (const c of existing) {
      await this.stopSession(c.Id).catch(() => {});
    }
  }

  async stopSession(containerId: string): Promise<void> {
    try {
      const container = this.docker.getContainer(containerId);
      const info = await container.inspect();
      const sessionId = info.Config.Labels.sessionId;
      await container.stop();

      if (sessionId) {
        const safeSessionId = sessionId.replace(/_/g, '-');
        // Find and stop localstack
        const lsContainers = await this.docker.listContainers({
          all: true,
          filters: { label: [`sessionId=${sessionId}`, `role=localstack`] }
        });
        for (const ls of lsContainers) {
          await this.docker.getContainer(ls.Id).stop().catch(() => {});
        }
        
        // Remove network
        try {
          const netName = `net-${safeSessionId}`;
          const network = this.docker.getNetwork(netName);
          await network.remove();
        } catch (e) {
          // Ignore
        }
      }
    } catch (e) {
      // Ignore if already stopped
    }
  }

  async execCommand(containerId: string, cmd: string[], timeoutMs = 15000): Promise<{ output: string; exitCode: number; timedOut?: boolean }> {
    const container = this.docker.getContainer(containerId);

    const exec = await container.exec({
      Cmd: cmd,
      AttachStdout: true,
      AttachStderr: true,
      Env: ['AWS_ENDPOINT_URL=http://localstack:4566']
    });

    const stream = await exec.start({});
    
    return new Promise((resolve, reject) => {
      let output = '';
      // A validation command that never exits would otherwise hang the request forever
      const timer = setTimeout(() => {
        stream.destroy();
        resolve({ output, exitCode: 124, timedOut: true });
      }, timeoutMs);

      stream.on('data', (chunk) => {
        if (chunk.length > 8) {
          output += chunk.slice(8).toString();
        } else {
          output += chunk.toString();
        }
      });

      stream.on('end', async () => {
        clearTimeout(timer);
        const info = await exec.inspect();
        // A missing exit code must not count as a pass
        resolve({ output, exitCode: info.ExitCode ?? 1 });
      });

      stream.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }
}

// LAB_BACKEND=cloud runs labs on Docker Cloud Sandboxes; anything else uses local Docker
export const orchestrator: LabBackend = process.env.LAB_BACKEND === 'cloud' ? new CloudLabs() : new DockerOrchestrator();
