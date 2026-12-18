'use client';
import Link, { useLinkStatus } from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/client';
import { BellIcon, CloseIcon } from '@/lib/icons';
import Logo from '../Logo';
import { AdminContext, ago } from './ui';
import { CalendarCheckIcon, DashboardIcon, InboxIcon, LogOutIcon, MenuIcon, MicIcon, SettingsIcon, ShieldIcon, StarIcon } from './icons';

const NAV = [
  { href: '/admin', label: 'Dashboard', exact: true, Icon: DashboardIcon },
  { href: '/admin/enquiries', label: 'Enquiries', badge: 'enquiries', Icon: InboxIcon },
  { href: '/admin/artists', label: 'Artists', Icon: MicIcon },
  { href: '/admin/bookings', label: 'Bookings & reviews', Icon: CalendarCheckIcon },
  { href: '/admin/reviews', label: 'Review approvals', badge: 'reviews', Icon: StarIcon },
  { href: '/admin/admins', label: 'Admins', Icon: ShieldIcon },
  { href: '/admin/settings', label: 'Settings', Icon: SettingsIcon },
];

/** Shown inside a nav Link while its page is still loading, so a click is acknowledged at once. The active (orange) state only moves once the new page is ready. Takes no layout space. */
function NavPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span aria-hidden="true" style={{ display: 'inline-block', position: 'relative', width: 0, height: 0, marginLeft: -8 }}>
      <span style={{ position: 'absolute', left: 4, top: -4, width: 8, height: 8, borderRadius: '50%', background: 'var(--orange-2)', animation: 'fade .5s ease infinite alternate' }} />
    </span>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<any>(null);
  const [badges, setBadges] = useState({ enquiries: 0, reviews: 0 });
  const [dashboard, setDashboard] = useState<any>(null);
  const [notes, setNotes] = useState<{ unread: number; notifications: any[] }>({ unread: 0, notifications: [] });
  const inflight = useRef<Promise<void> | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ m: string; err: boolean } | null>(null);
  const timer = useRef<any>(undefined);

  const toast = useCallback((m: string, err = false) => {
    setToastMsg({ m, err });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Callers that ask while a refresh is already running share it, instead of firing the same two requests again.
  const refreshBadges = useCallback(() => {
    if (inflight.current) return inflight.current;
    const p = (async () => {
      try {
        const [d, n] = await Promise.all([adminApi.get('/dashboard'), adminApi.get('/notifications')]);
        setBadges({ enquiries: d.newEnquiries, reviews: d.pendingReviews });
        setDashboard(d);
        setNotes(n);
      } catch { /* a 401 redirects elsewhere */ }
    })().finally(() => { inflight.current = null; });
    inflight.current = p;
    return p;
  }, []);

  useEffect(() => {
    adminApi.get('/auth/me').then((r) => setAdmin(r.admin)).catch(() => router.replace('/admin/login'));
  }, [router]);

  useEffect(() => {
    if (!admin) return;
    refreshBadges();
    const t = setInterval(refreshBadges, 30000);
    return () => clearInterval(t);
  }, [admin, refreshBadges]);

  useEffect(() => { setBellOpen(false); setMenuOpen(false); setNavOpen(false); }, [path]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  async function openBell() {
    const next = !bellOpen;
    setBellOpen(next);
    setMenuOpen(false);
    if (next && notes.unread > 0) {
      await adminApi.post('/notifications/seen').catch(() => {});
      setTimeout(refreshBadges, 4000); // keep the "unread" highlight visible while the list is open
    }
  }

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    await adminApi.post('/auth/logout').catch(() => {});
    router.replace('/admin/login');
  }

  if (!admin) return <div className="login"><p className="muted">Loading…</p></div>;

  return (
    <AdminContext.Provider value={{ admin, toast, badges, refreshBadges, dashboard, notes }}>
      <div className="adm">
        <header className="adm-top">
          <div className="adm-top__brand">
            <button type="button" className="icon-btn adm-menu-btn" aria-label={navOpen ? 'Close menu' : 'Open menu'} aria-expanded={navOpen} aria-controls="adm-nav" onClick={() => { setNavOpen((o) => !o); setBellOpen(false); setMenuOpen(false); }}>{navOpen ? <CloseIcon /> : <MenuIcon />}</button>
            <Link href="/admin" style={{ display: 'flex', alignItems: 'center' }} aria-label="Dashboard"><Logo /><span className="tag">Admin</span></Link>
          </div>
          <div className="adm-top__right">
            <div className="bell" style={{ position: 'relative' }}>
              <button className="icon-btn" aria-label={`Notifications${notes.unread ? `, ${notes.unread} unread` : ''}`} aria-expanded={bellOpen} onClick={openBell}>
                <BellIcon />
                {notes.unread > 0 && <span className="dot">{notes.unread > 9 ? '9+' : notes.unread}</span>}
              </button>
              {bellOpen && (
                <div className="dropdown" role="menu">
                  <div className="dd-title">Notifications</div>
                  {notes.notifications.length === 0 && <p className="muted" style={{ padding: 16, fontSize: 14 }}>No notifications yet. New enquiries and reviews will show up here.</p>}
                  {notes.notifications.map((n) => (
                    <Link key={n.id} href={n.link || '/admin'} className={n.unread ? 'unread' : ''}>
                      <strong style={{ fontSize: 14 }}>{n.title}</strong>
                      {n.body && <small>{n.body}</small>}
                      <small>{ago(n.created_at)}</small>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <button className="adm-user" onClick={() => { setMenuOpen((o) => !o); setBellOpen(false); }} aria-expanded={menuOpen} aria-label="Account menu">
                <span className="adm-user__av" aria-hidden="true">{(admin.name || '?').trim().charAt(0).toUpperCase()}</span>
                <span className="adm-user__name">{admin.name.split(' ')[0]}</span>
              </button>
              {menuOpen && (
                <div className="dropdown" style={{ width: 240 }}>
                  <div className="dd-head"><strong>{admin.name}</strong><small>{admin.email}</small></div>
                  <Link className="dd-row" href="/admin/settings"><SettingsIcon size={16} /> Settings &amp; password</Link>
                  <button type="button" className="dd-item" onClick={logout} disabled={signingOut}><LogOutIcon size={16} /> {signingOut ? 'Signing out…' : 'Sign out'}</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="adm-body">
          {navOpen && <div className="adm-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
          <nav id="adm-nav" className={`adm-nav${navOpen ? ' is-open' : ''}`} aria-label="Admin">
            {NAV.map((n) => {
              const on = n.exact ? path === n.href : path.startsWith(n.href);
              const count = n.badge ? (badges as any)[n.badge] : 0;
              return (
                <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}>
                  <n.Icon /><span className="nav-label">{n.label}</span>{count > 0 && <span className="count" aria-label={`${count} waiting`}>{count > 99 ? '99+' : count}</span>}<NavPending />
                </Link>
              );
            })}
          </nav>
          <main className="adm-main">{children}</main>
        </div>
        {toastMsg && <div className={`toast${toastMsg.err ? ' is-error' : ''}`} role="status">{toastMsg.m}</div>}
      </div>
    </AdminContext.Provider>
  );
}
