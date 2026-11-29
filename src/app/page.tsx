import fs from 'fs';
import path from 'path';
import Link from 'next/link';
import { LogoMark } from '@/components/Logo';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PlayableShell } from '@/components/home/PlayableShell';
import { LessonAccordion, Stage } from '@/components/home/LessonAccordion';
import { FirstLabDialog } from '@/components/home/FirstLabDialog';
import { Reveal } from '@/components/home/Reveal';
import { COURSE_ORDER } from '@/lib/courseCatalog';
import './home.css';


type CourseJson = {
  slug: string;
  title: string;
  description: string;
  published?: boolean;
  modules: { title: string; lessons?: { slug: string; title: string }[] }[];
};

// The course.json files are the source of truth for content, so the homepage reads them directly
function loadCourses() {
  const dir = path.join(process.cwd(), 'src/content/courses');
  return COURSE_ORDER.map((slug) => {
    const course: CourseJson = JSON.parse(fs.readFileSync(path.join(dir, slug, 'course.json'), 'utf8'));
    const lessons = course.modules.flatMap((m) => m.lessons ?? []);
    return {
      slug: course.slug,
      title: course.title,
      description: course.description,
      modules: course.modules.map((m) => ({ title: m.title, lessons: m.lessons?.length ?? 0 })),
      lessonCount: lessons.length,
      firstLessonUrl: `/courses/${course.slug}/lessons/${lessons[0]?.slug}`,
      secondLessonTitle: lessons[1]?.title,
    };
  });
}

const WORDMARK = 'ROOTCAMP';
// Block heights (percent of the band) and colours for the footer wordmark
const BLOCKS = [100, 72, 88, 64, 94, 78, 100, 66];
const BLOCK_COLOURS = ['var(--red)', 'var(--blue)', 'var(--yellow)', 'var(--accent)'];

export default async function Home() {
  const session = await getServerSession(authOptions);
  const courses = loadCourses();
  const totalLessons = courses.reduce((n, c) => n + c.lessonCount, 0);
  const linux = courses[0];
  const python = courses.find((c) => c.slug === 'python-foundations')!;

  const stages: Stage[] = [
    {
      name: 'Read the briefing',
      text: 'Each lesson opens as a short mission briefing: what you are about to do and why it matters on a real server.',
      fragment: (
        <div className="frag frag-brief" data-ui>
          <p className="frag-title">Ghost Protocol: Finding the Blackbox</p>
          <p>
            Listen up, Recruit. You&rsquo;ve been dropped into a compromised server at CloudCorp HQ. Our agents have
            hidden a critical data packet, the Blackbox, somewhere in this directory.
          </p>
          <p>Your first directive: <code>ls</code></p>
        </div>
      ),
    },
    {
      name: 'Type in your own box',
      text: 'Beside the briefing sits a terminal wired to a container that belongs to you: Ubuntu for Linux, the AWS CLI for cloud, Terraform for infrastructure.',
      fragment: (
        <pre className="frag frag-term" data-ui>
          <code>{`root@6f025d0da4a0:/workspace# ls -l
total 12
-rw------- 1 agent agent  512 blackbox.secret
-rw-r--r-- 1 agent agent  231 briefing.txt
drwxr-xr-x 2 agent agent 4096 logs
root@6f025d0da4a0:/workspace# `}</code>
        </pre>
      ),
    },
    {
      name: 'Press check',
      text: 'The check runs a real command inside your container, such as ls -l | grep secret. The step only counts if it succeeds.',
      fragment: (
        <div className="frag frag-check" data-ui>
          <p className="frag-title">Locate the encrypted blackbox</p>
          <p className="frag-cmd"><code>ls -l | grep secret</code></p>
          <span className="frag-button">Check my work</span>
          <p className="frag-ok">Step completed</p>
        </div>
      ),
    },
    {
      name: 'Ask the tutor',
      text: 'Stuck? The AI tutor reads your recent terminal output and explains the error you actually got, without handing over the answer.',
      fragment: (
        <div className="frag frag-chat" data-ui>
          <p className="msg me">cat says permission denied?</p>
          <p className="msg tutor">
            Look at the start of that line: <code>-rw-------</code>. Only the file&rsquo;s owner can read it. Which
            command tells you who you are logged in as?
          </p>
        </div>
      ),
    },
    {
      name: 'Move on',
      text: 'Pass every step and the lesson is saved to your account. Close the tab, come back tomorrow, carry on where you stopped.',
      fragment: (
        <div className="frag frag-next" data-ui>
          <p className="frag-title">Mission accomplished</p>
          <p>Next: {linux.secondLessonTitle}</p>
          <span className="frag-button">Next mission →</span>
        </div>
      ),
    },
  ];

  const history = [
    { src: '/history/punched-card.jpg', w: 1920, h: 926, alt: 'An IBM punched card with rows of printed digits and punched holes', caption: 'Punched card. Before programs were text, they were holes in paper.', grow: 3, field: 'var(--red)' },
    { src: '/history/teletype.jpg', w: 1920, h: 1280, alt: 'A beige Teletype Model 33 with a paper roll and keyboard', caption: 'Teletype Model 33, 1963. The tty in /dev/tty is named after machines like this.', grow: 2, field: 'var(--blue)' },
    { src: '/history/vt100.jpg', w: 1920, h: 1440, alt: 'A DEC VT100 terminal on display at the Computer History Museum', caption: 'DEC VT100, 1978. Its escape codes still colour your terminal today.', grow: 2, field: 'var(--yellow)', dark: true },
    { src: '/history/trs80.jpg', w: 1920, h: 1080, alt: 'A Star Trek text game on a Radio Shack TRS-80 video display', caption: 'Star Trek, a text game, on a TRS-80 display, 1977. The prompt came home.', grow: 3, field: 'var(--accent)' },
  ];

  const features = [
    { name: 'Your own box', text: 'Each course gets its own container: one CPU, 256 MB and a /workspace that survives a restart. Break it and start again.' },
    { name: 'Checked, not ticked', text: 'Progress is earned by commands that pass inside your container, never by a button that says done.' },
    { name: 'A tutor that sees', text: 'The AI tutor reads your recent terminal output, so it answers the error on your screen instead of a generic one.' },
    { name: 'AWS, no bill', text: 'The AWS and Terraform labs talk to LocalStack, a local stand-in for AWS. Create buckets and servers with no account and no charges.' },
    { name: 'Progress that stays', text: 'Passed steps are saved on the server, so a refresh or a new laptop never sends you back to the start.' },
    { name: `${totalLessons} lessons`, text: 'Python and SQL for programming and data; Linux, Bash, Git, Docker, GitHub Actions, AWS and Terraform for DevOps.' },
  ];

  return (
    <div className="home">
      <link rel="preconnect" href="https://api.fontshare.com" />
      <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
      <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=panchang@700&f[]=switzer@400,500&display=swap" precedence="default" />
      <Reveal />

      <header className="nav">
        <Link href="/" className="nav-mark"><LogoMark className="nav-logo" />Rootcamp</Link>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#courses">Courses</a>
          <Link href="/community">Community</Link>
        </nav>
        {session ? (
          <Link href="/dashboard" className="btn btn-small">My learning</Link>
        ) : (
          <span className="nav-account">
            <Link href="/login">Sign in</Link>
            <Link href="/register" className="btn btn-small">Start free</Link>
          </span>
        )}
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <h1 id="hero-title" className="hero-title lines">
          <span className="line"><span data-line style={{ ['--i' as string]: 0 }}>Learn by</span></span>
          <span className="line"><span data-line style={{ ['--i' as string]: 1 }}>typing</span></span>
        </h1>
        <div className="hero-row">
          <p className="hero-sentence hero-after">
            Python, SQL, Linux, Git, Docker, AWS and Terraform, taught in a real terminal. Every lesson opens your own
            container, and every step is checked inside it.
          </p>
          <div className="hero-shell hero-after">
            <PlayableShell firstLessonUrl={linux.firstLessonUrl} />
          </div>
          <p className="hero-fact hero-after">
            {courses.length} courses, {totalLessons} lessons.<br />Free to start.
          </p>
        </div>
      </section>

      <section id="how" className="how" aria-labelledby="how-title">
        <div className="how-intro">
          <h2 id="how-title" data-reveal>How a lesson works</h2>
          <p data-reveal style={{ ['--d' as string]: 1 }}>
            There are no videos. Every one of the {totalLessons} lessons follows the same five moves, and the middle
            three happen in a real shell.
          </p>
        </div>
        <div data-reveal style={{ ['--d' as string]: 2 }}>
          <LessonAccordion stages={stages} />
        </div>
      </section>

      <section className="history" aria-labelledby="history-title">
        <div className="history-intro">
          <h2 id="history-title" data-reveal>Fifty years, one prompt</h2>
          <p data-reveal style={{ ['--d' as string]: 1 }}>
            The command line has outlived every interface built around it. What you type into a cloud server today
            is what operators typed into these.
          </p>
        </div>
        <div className="history-row">
          {history.map((h, i) => (
            <figure
              key={h.src}
              className={h.dark ? 'era is-dark' : 'era'}
              style={{ ['--grow' as string]: h.grow, ['--field' as string]: h.field, ['--d' as string]: i }}
              data-reveal
            >
              <div className="era-pic">
                <img src={h.src} width={h.w} height={h.h} alt={h.alt} loading="lazy" />
              </div>
              <figcaption>{h.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="courses" className="courses" aria-labelledby="courses-title">
        <h2 id="courses-title" className="courses-word" data-reveal>Courses</h2>
        <div className="bars">
          {courses.map((c, i) => (
            <details key={c.slug} className="bar" open={i === 0} data-reveal style={{ ['--d' as string]: i }}>
              <summary>
                <span className="bar-name">{c.title}</span>
                <span className="bar-count">{c.lessonCount} lessons</span>
              </summary>
              <div className="bar-panel">
                <p className="bar-desc">{c.description}</p>
                <ul>
                  {c.modules.map((m) => (
                    <li key={m.title}>
                      <span>{m.title}</span>
                      <span className="num">{m.lessons}</span>
                    </li>
                  ))}
                </ul>
                <Link href={c.firstLessonUrl} className="bar-link">Start with lesson one →</Link>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="features" aria-labelledby="features-title">
        {/* The heading is the list's first line, set at the same size in the soft ink */}
        <h2 id="features-title" className="cap-head" data-reveal>What you get</h2>
        <dl className="caps">
          {features.map((f, i) => (
            <div key={f.name} className="cap" data-reveal style={{ ['--d' as string]: i + 1 }}>
              <dt>{f.name}</dt>
              <dd>{f.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="cta" aria-labelledby="cta-title">
        <div className="cta-copy">
          <h2 id="cta-title" data-reveal>Your shell<br />is ready</h2>
          <p data-reveal style={{ ['--d' as string]: 1 }}>
            Create a free account and your first container starts the moment you open lesson one.
          </p>
        </div>
        <div className="cta-dialog" data-reveal style={{ ['--d' as string]: 2 }}>
          <FirstLabDialog
            tracks={[
              { label: 'Python', url: python.firstLessonUrl },
              { label: 'Linux', url: linux.firstLessonUrl },
            ]}
          />
        </div>
      </section>

      <footer className="foot">
        <div className="blocks" role="img" aria-label="Rootcamp">
          {WORDMARK.split('').map((ch, i) => (
            <span
              key={i}
              className="block"
              style={{ height: `${BLOCKS[i]}%`, background: BLOCK_COLOURS[i % BLOCK_COLOURS.length] }}
              aria-hidden="true"
            >
              {ch}
            </span>
          ))}
        </div>
        <div className="foot-cols">
          <ul>
            <li><Link href="/courses">All courses</Link></li>
            <li><Link href="/dashboard">My learning</Link></li>
          </ul>
          <ul>
            <li><Link href="/community">Community</Link></li>
            <li><a href="#how">How it works</a></li>
          </ul>
          <ul>
            <li><Link href="/login">Sign in</Link></li>
            <li><Link href="/register">Create an account</Link></li>
          </ul>
          <p className="credits">
            Pictures:{' '}
            <a href="https://commons.wikimedia.org/w/index.php?curid=1406914">Punched card</a> by Mutatis mutandis,{' '}
            <a href="https://creativecommons.org/licenses/by/2.5/">CC BY 2.5</a>;{' '}
            <a href="https://commons.wikimedia.org/w/index.php?curid=195486499">Teletype ASR-33</a> by PantheraLeo1359531,{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>;{' '}
            <a href="https://commons.wikimedia.org/w/index.php?curid=80676648">VT100 Terminal</a> by Ik T,{' '}
            <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>;{' '}
            <a href="https://commons.wikimedia.org/w/index.php?curid=81253238">Star Trek ASCII VT100 game</a> by Patrick Mueller,{' '}
            <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>. All via Wikimedia Commons.
          </p>
        </div>
        <div className="foot-last">
          <span>© {new Date().getFullYear()} Rootcamp</span>
          <a href="#hero-title" className="btn btn-small">Back to top</a>
        </div>
      </footer>
    </div>
  );
}
