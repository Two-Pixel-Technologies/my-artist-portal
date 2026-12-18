'use client';
import { useEffect, useRef } from 'react';

// One shared scroll lock, so overlapping or rapidly re-opened overlays can never unlock the page early or leave it locked.
let locks = 0;
let saved: { y: number; overflow: string; paddingRight: string } | null = null;

function lockScroll() {
  if (locks++ > 0) return;
  const root = document.documentElement;
  const y = window.scrollY;
  // Hiding the page scrollbar widens the viewport. Reserve exactly that width so nothing (content, sticky header, fixed glow) moves.
  const gutter = window.innerWidth - root.clientWidth;
  saved = { y, overflow: root.style.overflow, paddingRight: root.style.paddingRight };
  if (gutter > 0) {
    root.style.paddingRight = `${gutter}px`;
    root.style.setProperty('--sb-gutter', `${gutter}px`);
  }
  root.style.overflow = 'hidden';
}

function unlockScroll() {
  if (--locks > 0 || !saved) return;
  const root = document.documentElement;
  const { y, overflow, paddingRight } = saved;
  saved = null;
  root.style.overflow = overflow;
  root.style.paddingRight = paddingRight;
  root.style.removeProperty('--sb-gutter');
  if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
}

/** Bottom sheet on phones, centred dialog on larger screens. Traps focus, closes on Esc / backdrop. */
export default function Sheet({ onClose, children, wide, label }: { onClose: () => void; children: React.ReactNode; wide?: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    lockScroll();
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !ref.current) return;
      const f = ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockScroll();
      prev?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`sheet${wide ? ' sheet--wide' : ''}`}>
        <div className="sheet__grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
