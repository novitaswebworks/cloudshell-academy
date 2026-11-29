import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { LAB_TAG } from '@/lib/labImage';

export const dynamic = 'force-dynamic';

// How this deployment is set up, read from its environment. Values that are secrets show only whether they are set.
function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="grid gap-1 px-5 py-3 sm:grid-cols-[220px_1fr]">
      <dt className="text-sm text-neutral-400">{label}</dt>
      <dd className="text-sm text-white">
        {value}
        {note && <span className="block text-[13px] text-neutral-500">{note}</span>}
      </dd>
    </div>
  );
}

const set = (v: string | undefined) => (v ? 'Set' : <span className="text-amber-400">Not set</span>);

export default async function AdminSettingsPage() {
  const session = await getServerSession(authOptions);
  const env = process.env;
  const cloud = env.LAB_BACKEND === 'cloud';
  const aiReady = !!((env.AI_BASE_URL && env.AI_MODEL && env.AI_API_KEY) || env.GEMINI_API_KEY);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Settings</h1>
        <p className="mt-1 text-sm text-neutral-400">
          How this site is set up. These come from the environment variables in Vercel (Project → Settings → Environment Variables).
        </p>
      </div>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900">
        <div className="flex items-baseline justify-between border-b border-neutral-800 px-5 py-3.5">
          <h2 className="font-semibold text-white">Your account</h2>
          <Link href="/settings" className="text-sm text-neutral-400 hover:text-white">Change email or password →</Link>
        </div>
        <dl className="divide-y divide-neutral-800">
          <Row label="Email" value={session?.user?.email ?? '—'} />
          <Row label="Name" value={session?.user?.name || '—'} />
          <Row label="Role" value="Admin" />
        </dl>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900">
        <h2 className="border-b border-neutral-800 px-5 py-3.5 font-semibold text-white">Labs</h2>
        <dl className="divide-y divide-neutral-800">
          <Row label="Where labs run" value={cloud ? 'Docker Cloud Sandboxes' : 'Docker on this server'} note={cloud ? 'One small VM per student and course' : 'Set LAB_BACKEND=cloud to use cloud labs'} />
          {cloud && <Row label="Docker account" value={env.DOCKER_SANDBOX_USER ?? <span className="text-amber-400">Not set</span>} note={`Access token: ${env.DOCKER_SANDBOX_PAT ? 'set' : 'not set'}`} />}
          <Row label="Lab image" value={`cloudshell-lab:${LAB_TAG}`} note="Docker course: cloudshell-lab-docker. Raise LAB_TAG in src/lib/labImage.ts when labs/ changes." />
          {cloud && <Row label="Idle stop" value={`${env.LAB_IDLE_MINUTES ?? 20} minutes`} note="A lab stops when unused; files are kept" />}
          {cloud && <Row label="Unused labs deleted after" value={`${env.LAB_KEEP_DAYS ?? 7} days`} note={`Every night. Cleanup secret: ${env.CRON_SECRET ? 'set' : 'not set'}`} />}
        </dl>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900">
        <h2 className="border-b border-neutral-800 px-5 py-3.5 font-semibold text-white">AI tutor</h2>
        <dl className="divide-y divide-neutral-800">
          <Row label="Status" value={aiReady ? 'On' : <span className="text-amber-400">Off: no AI provider set</span>} />
          <Row label="Model" value={env.AI_MODEL || (env.GEMINI_API_KEY ? env.GEMINI_MODEL || 'gemini-2.5-flash' : '—')} note={env.AI_BASE_URL ? new URL(env.AI_BASE_URL).host : undefined} />
          <Row label="API key" value={set(env.AI_API_KEY || env.GEMINI_API_KEY)} />
        </dl>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900">
        <h2 className="border-b border-neutral-800 px-5 py-3.5 font-semibold text-white">Limits</h2>
        <dl className="divide-y divide-neutral-800">
          <Row label="Sign-in" value="10 tries per account, 30 per IP address" note="every 15 minutes" />
          <Row label="Sign-up" value="5 per IP address" note="every hour" />
          <Row label="AI tutor" value="20 questions per 10 minutes, 150 a day" note="per student" />
          <Row label="Lab starts" value="30 an hour per student" note={cloud ? 'and one running lab per student' : undefined} />
        </dl>
      </section>
    </div>
  );
}
