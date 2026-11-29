import { courseLook } from '@/lib/courseCatalog';

// The course's short name set on its flat poster colour, in the homepage's display face
export function CourseMark({ slug, className = '' }: { slug: string; className?: string }) {
  const look = courseLook(slug);
  return (
    <div
      className={`@container flex items-end p-4 ${className}`}
      style={{ background: look.field, color: look.ink }}
      aria-hidden="true"
    >
      {/* Sized to the block: Panchang is very wide, so a long name like TERRAFORM shrinks to fit */}
      <span
        className="font-display font-bold uppercase leading-none tracking-[-0.02em]"
        style={{ fontSize: `min(28px, ${(100 / (look.short.length * 1.1)).toFixed(1)}cqw)` }}
      >
        {look.short}
      </span>
    </div>
  );
}
