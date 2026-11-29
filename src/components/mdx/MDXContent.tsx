import { MDXRemote } from 'next-mdx-remote/rsc';
import { Quiz } from '@/components/Quiz';

interface MDXRemoteProps {
  source: string;
}

export function MDXContent({ source }: MDXRemoteProps) {
  const components = {
    // The lab terminal is docked beside the lesson (below it on phones); in the text, point to it
    Terminal: () => (
      <p className="not-prose my-6 border-l-2 border-brand-400 pl-4 text-[15px] text-neutral-300">
        Try it now in your lab terminal, <span className="hidden lg:inline">on the right</span>
        <span className="lg:hidden">below this lesson</span>.
      </p>
    ),
    Quiz,
  };

  return (
    <div className="prose prose-neutral max-w-none dark:prose-invert prose-headings:font-semibold prose-headings:tracking-tight prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-neutral-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-normal prose-code:text-brand-200 prose-pre:bg-neutral-900 prose-pre:border prose-pre:border-neutral-800 prose-a:text-brand-300">
      <MDXRemote source={source} components={components} />
    </div>
  );
}
