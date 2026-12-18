'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './Logo';
import { CloseIcon, MenuIcon } from '@/lib/icons';

// Portal navigation. The main-website items are shown for brand consistency but are intentionally NOT linked yet
// (no href, no redirect). "View Artists" and the logo open the portal home.
const SOON = ['About', 'Need Artists', 'For Artists', 'Contact'];

export default function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const viewActive = path === '/' || path.startsWith('/artists');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" aria-label="myartist.in home" className="site-header__logo" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav className="nav" aria-label="Main">
          {SOON.map((label) => (
            <span key={label} className="nav-item" aria-disabled="true" title="Coming soon">{label}</span>
          ))}
        </nav>

        <div className="site-header__actions">
          <span className="nav-pill nav-pill--outline" aria-disabled="true" title="Coming soon">Join Waitlist</span>
          <Link href="/" className="nav-pill nav-pill--active" aria-current={viewActive ? 'page' : undefined}>View Artists</Link>
        </div>

        <button className="icon-btn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="portal-mobile-nav" onClick={() => setOpen((o) => !o)}>
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {open && (
        <nav className="mobile-nav" id="portal-mobile-nav" aria-label="Mobile">
          {[...SOON, 'Join Waitlist'].map((label) => (
            <span key={label} className="mobile-nav__item" aria-disabled="true">{label}</span>
          ))}
          <Link href="/" className="mobile-nav__item is-active" aria-current={viewActive ? 'page' : undefined} onClick={() => setOpen(false)}>View Artists</Link>
        </nav>
      )}
    </header>
  );
}
