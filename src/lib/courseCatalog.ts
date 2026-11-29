import { readLesson } from '@/lib/lessons';

// Courses are grouped into tracks; within a track they are listed in the suggested order
export const TRACKS = [
  { id: 'programming', title: 'Programming', blurb: 'Write real programs from your first line of code.' },
  { id: 'data', title: 'Data', blurb: 'Ask questions of data with SQL.' },
  { id: 'devops', title: 'Linux, DevOps and Cloud', blurb: 'The shell, version control, containers, pipelines and the cloud.' },
] as const;
export type TrackId = (typeof TRACKS)[number]['id'];

// Suggested learning order, easiest first; shared by the homepage, the course list and the dashboard
export const COURSE_ORDER = [
  'python-foundations',
  'sql-sqlite',
  'linux-basics',
  'bash-scripting-pro',
  'git-essentials',
  'docker-fundamentals',
  'github-actions-mastery',
  'aws-cloud-practitioner',
  'terraform-mastery',
];

// How each course looks (a short name on a flat poster colour, matching the homepage) and what its lab runs.
// Short names replace the old CDN logos, one of which (AWS) no longer exists.
export const COURSE_LOOK: Record<string, { short: string; field: string; ink: string; lab: string; track: TrackId }> = {
  'python-foundations': { short: 'Python', field: '#1e4bd7', ink: '#ffffff', lab: 'Ubuntu 24.04 container with Python 3.12 and nano', track: 'programming' },
  'sql-sqlite': { short: 'SQL', field: '#0c7866', ink: '#ffffff', lab: 'Container with SQLite and a practice shop database', track: 'data' },
  'linux-basics': { short: 'Linux', field: '#d71e1e', ink: '#ffffff', lab: 'Ubuntu 24.04 container', track: 'devops' },
  'bash-scripting-pro': { short: 'Bash', field: '#1e4bd7', ink: '#ffffff', lab: 'Ubuntu 24.04 container with bash and jq', track: 'devops' },
  'git-essentials': { short: 'Git', field: '#ffe927', ink: '#111111', lab: 'Container with Git and a practice GitHub remote', track: 'devops' },
  'docker-fundamentals': { short: 'Docker', field: '#0c7866', ink: '#ffffff', lab: 'Your own Docker engine (Docker-in-Docker)', track: 'devops' },
  'github-actions-mastery': { short: 'CI/CD', field: '#d71e1e', ink: '#ffffff', lab: 'Container with actionlint to check your workflows', track: 'devops' },
  'aws-cloud-practitioner': { short: 'AWS', field: '#1e4bd7', ink: '#ffffff', lab: 'AWS CLI against LocalStack: simulated AWS, no account or bill', track: 'devops' },
  'terraform-mastery': { short: 'Terraform', field: '#ffe927', ink: '#111111', lab: 'Terraform and the AWS CLI against LocalStack', track: 'devops' },
};

const FALLBACK_LOOK = { short: 'Course', field: '#2e2e2e', ink: '#ffffff', lab: 'Linux container', track: 'devops' as TrackId };
export const courseLook = (slug: string) => COURSE_LOOK[slug] ?? FALLBACK_LOOK;

export function sortCourses<T extends { slug: string }>(courses: T[]) {
  const rank = (slug: string) => (COURSE_ORDER.includes(slug) ? COURSE_ORDER.indexOf(slug) : COURSE_ORDER.length);
  return [...courses].sort((a, b) => rank(a.slug) - rank(b.slug));
}

// Number of checked steps per lesson, read from the lesson files (a real figure to show instead of invented hours)
export async function stepCounts(contentPaths: string[]) {
  const counts = await Promise.all(
    contentPaths.map((p) => readLesson(p).then((l) => l.steps.length).catch(() => 0)),
  );
  return new Map(contentPaths.map((p, i) => [p, counts[i]]));
}
