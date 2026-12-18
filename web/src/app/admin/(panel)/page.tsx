'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ago, Empty, ErrorBox, SkeletonBlock, STATUS_LABEL, useAdmin } from '@/components/admin/ui';
import { CalendarCheckIcon, InboxIcon, MessageIcon, MicIcon, StarIcon, UsersIcon } from '@/components/admin/icons';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const { admin, dashboard: d, notes: n, refreshBadges } = useAdmin();
  // Every visit fetches fresh numbers (shared with the nav badges and the bell, so it is one request pair, not two). Nothing is shown until that fetch has finished.
  const [fresh, setFresh] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => { let live = true; setFresh(false); refreshBadges().finally(() => live && setFresh(true)); return () => { live = false; }; }, [refreshBadges, tick]);

  const first = admin.name.split(' ')[0];
  if (!fresh) {
    return (
      <>
        <div className="adm-hello"><h1>{greeting()}, {first}</h1><p>Loading your numbers…</p></div>
        <div className="stat-grid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="stat"><span className="sk" style={{ width: 30, height: 30, borderRadius: 9 }} /><span className="sk" style={{ width: '40%', height: 26 }} /><span className="sk" style={{ width: '70%' }} /></div>)}</div>
        <div className="two-col"><section className="panel"><SkeletonBlock lines={5} /></section><section className="panel"><SkeletonBlock lines={5} /></section></div>
      </>
    );
  }
  if (!d) return <><div className="adm-hello"><h1>{greeting()}, {first}</h1></div><ErrorBox message="Could not load the dashboard." onRetry={() => setTick((t) => t + 1)} /></>;

  const order = ['new', 'contacted', 'options_sent', 'booked', 'lost'];
  const pipe = order.map((s) => ({ s, n: d.pipeline.find((p: any) => p.status === s)?.n || 0 }));
  const max = Math.max(1, ...pipe.map((p) => p.n));
  const totalEnq = pipe.reduce((a, p) => a + p.n, 0);

  return (
    <>
      <div className="adm-hello">
        <h1>{greeting()}, {first}</h1>
        <p>{d.newEnquiries > 0 ? `${d.newEnquiries} new enquir${d.newEnquiries === 1 ? 'y is' : 'ies are'} waiting for a response.` : 'You are all caught up. No new enquiries are waiting.'}</p>
      </div>

      <div className="stat-grid">
        <Link href="/admin/enquiries?status=new" className={`stat${d.newEnquiries ? ' is-hot' : ''}`}><div className="stat__top"><span className="stat__ic"><InboxIcon size={16} /></span></div><div><b>{d.newEnquiries}</b><span>New enquiries</span></div></Link>
        <Link href="/admin/reviews" className={`stat${d.pendingReviews ? ' is-hot' : ''}`}><div className="stat__top"><span className="stat__ic"><StarIcon size={16} /></span></div><div><b>{d.pendingReviews}</b><span>Reviews to approve</span></div></Link>
        <Link href="/admin/bookings?awaiting=1" className="stat"><div className="stat__top"><span className="stat__ic"><MessageIcon size={16} /></span></div><div><b>{d.awaitingReview}</b><span>Past events, no review yet</span></div></Link>
        <Link href="/admin/bookings" className="stat"><div className="stat__top"><span className="stat__ic"><CalendarCheckIcon size={16} /></span></div><div><b>{d.upcomingBookings}</b><span>Upcoming bookings</span></div></Link>
        <Link href="/admin/artists" className="stat"><div className="stat__top"><span className="stat__ic"><MicIcon size={16} /></span></div><div><b>{d.activeArtists}</b><span>Active artists{d.pendingArtists ? <small className="stat__sub">{d.pendingArtists} pending approval</small> : null}</span></div></Link>
        <div className="stat"><div className="stat__top"><span className="stat__ic"><UsersIcon size={16} /></span></div><div><b>{d.whatsappClicks7d}</b><span>WhatsApp clicks · 7 days</span></div></div>
      </div>

      <div className="two-col">
        <section className="panel">
          <h2>Enquiry pipeline <span className="muted">{totalEnq} total</span></h2>
          {totalEnq === 0 ? <Empty icon={<InboxIcon size={20} />} title="No enquiries yet" hint="Enquiries from the public site will appear here as they arrive." /> : (
            <div style={{ display: 'grid', gap: 10 }}>
              {pipe.map(({ s, n: c }) => (
                <Link key={s} href={`/admin/enquiries?status=${s}`} className="pipe-row">
                  <span className="pipe-label">{STATUS_LABEL[s]}</span>
                  <span className="pipe-bar"><i style={{ width: `${(c / max) * 100}%` }} /></span>
                  <b>{c}</b>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Latest activity <Link href="/admin/enquiries" className="muted" style={{ fontWeight: 500 }}>View enquiries</Link></h2>
          {!n || n.notifications.length === 0 ? <Empty icon={<MessageIcon size={20} />} title="Nothing yet" hint="New enquiries and reviews will appear here." /> : (
            <div className="feed">
              {n.notifications.slice(0, 6).map((x: any) => (
                <Link key={x.id} href={x.link || '/admin'}>
                  <strong>{x.title}</strong>
                  <small>{[x.body, ago(x.created_at)].filter(Boolean).join(' · ')}</small>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Most enquired artists <span className="muted">last 30 days</span></h2>
          {d.topArtists.length === 0 ? <Empty icon={<MicIcon size={20} />} title="No enquiries for artists yet" hint="Artists that visitors enquire about most will be ranked here." /> : (
            <div className="rank">{d.topArtists.map((a: any, i: number) => <div key={a.public_id}><span className="n">{i + 1}</span><span className="mono row-id" style={{ color: 'var(--orange-2)' }}>{a.public_id}</span><span className="nm">{a.name}</span><span className="v">{a.enquiries}</span></div>)}</div>
          )}
        </section>

        <section className="panel">
          <h2>Most WhatsApp clicks <span className="muted">last 30 days</span></h2>
          {d.whatsappTop.length === 0 ? <Empty icon={<UsersIcon size={20} />} title="No WhatsApp clicks yet" hint="Clicks on an artist's WhatsApp button on the public site are counted here." /> : (
            <div className="rank">{d.whatsappTop.map((a: any, i: number) => <div key={a.public_id}><span className="n">{i + 1}</span><span className="mono row-id" style={{ color: 'var(--orange-2)' }}>{a.public_id}</span><span className="nm">{a.name}</span><span className="v">{a.clicks}</span></div>)}</div>
          )}
        </section>
      </div>
    </>
  );
}
