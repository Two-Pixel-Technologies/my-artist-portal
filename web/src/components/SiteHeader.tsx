'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './Logo';
import { CloseIcon, MenuIcon } from '@/lib/icons';
import { MAIN_HOME_HREF, MAIN_NAV, MAIN_WAITLIST_HREF } from '@/lib/mainSite';

// Portal navigation. About / Need Artists / For Artists / Contact / Join Waitlist open the matching section of the
// main website (same tab, plain links, so Back and Forward work). "View Artists" opens the portal home; the logo opens the main website landing page.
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
        {/* The wordmark always leads to the main website's landing page (plain link, same tab). */}
        <a href={MAIN_HOME_HREF} aria-label="myartist.in home" className="site-header__logo">
          <Logo />
        </a>

        <nav className="nav" aria-label="Main">
          {MAIN_NAV.map((item) => (
            <a key={item.label} href={item.href} className="nav-item">{item.label}</a>
          ))}
        </nav>

        <div className="site-header__actions">
          <a href={MAIN_WAITLIST_HREF} className="nav-pill nav-pill--outline">Join Waitlist</a>
          <Link href="/" className="nav-pill nav-pill--active" aria-current={viewActive ? 'page' : undefined} onClick={() => setOpen(false)}>View Artists</Link>
          <button className="icon-btn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="portal-mobile-nav" onClick={() => setOpen((o) => !o)}>
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="mobile-nav" id="portal-mobile-nav" aria-label="Mobile">
          {MAIN_NAV.map((item) => (
            <a key={item.label} href={item.href} className="mobile-nav__item" onClick={() => setOpen(false)}>{item.label}</a>
          ))}
        </nav>
      )}
    </header>
  );
}
