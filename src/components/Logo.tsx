// Rootcamp's mark: a tent drawn as the shell's caret, with the cursor as the campfire in its door.
// Same drawing as src/app/icon.svg (the favicon).
export function LogoMark({ className = 'h-8 w-8', title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="64" height="64" rx="14" fill="#191919" />
      <path d="M11 47 L32 15 L53 47" fill="none" stroke="#2ea28f" strokeWidth="7" strokeLinejoin="miter" strokeLinecap="square" />
      <rect x="26" y="40" width="12" height="7" fill="#ffe927" />
    </svg>
  );
}

export const BRAND = 'Rootcamp';
