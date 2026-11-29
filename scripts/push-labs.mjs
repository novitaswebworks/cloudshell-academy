// Builds the lab image for x86_64 (what Docker Cloud Sandboxes run) and pushes it to Docker Hub as
// <DOCKER_SANDBOX_USER>/cloudshell-lab:2, which LAB_BACKEND=cloud uses. Needs `docker login` first.
// On an ARM Mac the build runs under emulation, so it takes several minutes of heavy CPU.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const user = process.env.DOCKER_SANDBOX_USER;
if (!user) {
  console.error('Set DOCKER_SANDBOX_USER (your Docker ID) in .env first.');
  process.exit(1);
}
const tag = `${user}/cloudshell-lab:2`;
console.log(`Building and pushing ${tag} for linux/amd64 ...`);
const r = spawnSync('docker', ['buildx', 'build', '--platform', 'linux/amd64', '--target', 'lab', '-t', tag, '--push', 'labs'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
