'use client';

import { useEffect } from 'react';

// Marks the page as scripted, then reveals each [data-reveal] element once as it scrolls in.
// Without script nothing is hidden: the hiding styles only apply under .js.
export function Reveal() {
  useEffect(() => {
    document.documentElement.classList.add('js');
    const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
