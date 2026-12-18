'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { adminApi, ApiError } from '@/lib/client';
import { ago, Drawer, Empty, ErrorBox, fmtDate, fmtDateTime, Field, Pager, Pill, SkeletonBlock, SkeletonRows, STATUS_LABEL, useAdmin, useDebounced, useGuard, useLoad, waLink } from '@/components/admin/ui';
import { InboxIcon, SearchIcon } from '@/components/admin/icons';

const STATUSES = ['new', 'contacted', 'options_sent', 'booked', 'lost'];

/** The server appends "--- Follow-up received <time> UTC ---" blocks when the same visitor writes again. Show them as separate, labelled entries. */
function splitMessage(msg: string | null) {
  if (!msg) return { first: '', followUps: [] as { when: string; text: string }[] };
  const parts = msg.split(/\n*--- Follow-up received (.+?) ---\n/);
  const followUps: { when: string; text: string }[] = [];
  for (let i = 1; i < parts.length; i += 2) followUps.push({ when: parts[i], text: (parts[i + 1] || '').trim() });
  return { first: parts[0].trim(), followUps };
}

function Inner() {
  const params = useSearchParams();
  const router = useRouter();
  const status = params.get('status') || 'all';
  const open = Number(params.get('open')) || null;
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(1);
  const { refreshBadges } = useAdmin();
  const { data, loading, error, reload } = useLoad(() => adminApi.get(`/enquiries?status=${status}&q=${encodeURIComponent(dq)}&page=${page}`), [status, dq, page]);
  useEffect(() => setPage(1), [status, dq]);
  const setStatus = (s: string) => router.push(s === 'all' ? '/admin/enquiries' : `/admin/enquiries?status=${s}`);
  const counts = data?.counts || {};
  const all = (Object.values(counts) as number[]).reduce((a, b) => a + b, 0);
  const closeTo = status === 'all' ? '/admin/enquiries' : `/admin/enquiries?status=${status}`;

  return (
    <>
      <div className="adm-title"><h1>Enquiries {data && <span className="count-chip">{all}</span>}</h1></div>
      <p className="adm-sub">Visitors never see an artist&apos;s name or number. Open an enquiry to reach out on WhatsApp, track the conversation and record the booking.</p>
      <div className="tabs" role="group" aria-label="Filter by status">
        <button className="chip chip--sm" aria-pressed={status === 'all'} onClick={() => setStatus('all')}>All<span className="tabn">{all}</span></button>
        {STATUSES.map((s) => <button key={s} className="chip chip--sm" aria-pressed={status === s} onClick={() => setStatus(s)}>{STATUS_LABEL[s]}<span className="tabn">{counts[s] || 0}</span></button>)}
      </div>
      <div className="toolbar"><div className="search-box"><SearchIcon size={18} /><input className="input" placeholder="Search name, phone, reference or artist ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search enquiries" /></div></div>

      {error && <ErrorBox message={`Could not load enquiries. ${error}`} onRetry={reload} />}

      <div className="tbl-wrap stack">
        <table className="tbl tbl--stack" style={{ minWidth: 700 }}>
          <thead><tr><th>Received</th><th>Visitor</th><th>Artist</th><th>Event</th><th>Status</th><th className="hide-md">Owner</th></tr></thead>
          <tbody>
            {loading && !data && <SkeletonRows rows={7} cols={6} />}
            {(data?.enquiries || []).map((e: any) => (
              <tr key={e.id} className="is-click" tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && router.push(`/admin/enquiries?${status !== 'all' ? `status=${status}&` : ''}open=${e.id}`)} onClick={() => router.push(`/admin/enquiries?${status !== 'all' ? `status=${status}&` : ''}open=${e.id}`)} style={loading ? { opacity: .6 } : undefined}>
                <td data-label="Received"><div>{ago(e.created_at)}</div><div className="sub">{fmtDateTime(e.created_at)}</div></td>
                <td data-label="Visitor"><div className="trunc"><strong>{e.name}</strong></div><div className="sub">{e.phone} · {e.ref}</div></td>
                <td data-label="Artist">{e.artist_public_id ? <><span className="mono row-id">{e.artist_public_id}</span><div className="sub trunc">{e.artist_name}</div></> : <span className="muted">General enquiry</span>}</td>
                <td data-label="Event"><div className="trunc">{[e.occasion, e.event_city].filter(Boolean).join(' · ') || '—'}</div><div className="sub">{e.event_date ? fmtDate(e.event_date) : ''}</div></td>
                <td data-label="Status"><Pill s={e.status} /></td>
                <td data-label="Owner" className="sub hide-md">{e.assigned_name || 'Unassigned'}</td>
              </tr>
            ))}
            {!loading && !error && data?.enquiries.length === 0 && (
              <tr><td colSpan={6} className="cell-wide"><Empty icon={<InboxIcon size={22} />} title={dq || status !== 'all' ? 'No enquiries match' : 'No enquiries yet'} hint={dq || status !== 'all' ? 'Try another search or status.' : 'When a visitor sends an enquiry from the public site it will appear here.'} /></td></tr>
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}

      {open && <EnquiryDrawer id={open} onClose={() => router.push(closeTo)} onChanged={() => { reload(); refreshBadges(); }} />}
    </>
  );
}

function EnquiryDrawer({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { toast } = useAdmin();
  const { data, error, reload } = useLoad(() => adminApi.get(`/enquiries/${id}`), [id]);
  const { data: admins } = useLoad(() => adminApi.get('/admins'), []);
  const [note, setNote] = useState('');
  const [booking, setBooking] = useState(false);
  const [bf, setBf] = useState<any>({ amount: '', commission: '', artistQuery: '', artistId: null });
  const [found, setFound] = useState<any[]>([]);
  const [saving, patchGuard] = useGuard();
  const [noting, noteGuard] = useGuard();
  const [booking_, bookGuard] = useGuard();
  const dq = useDebounced(bf.artistQuery, 250);
  useEffect(() => { if (booking && dq.length >= 1) adminApi.get(`/artists-lookup?q=${encodeURIComponent(dq)}`).then((r) => setFound(r.artists)).catch(() => {}); }, [dq, booking]);

  if (error && !data) return <Drawer title="Enquiry" onClose={onClose}><ErrorBox message={`Could not load this enquiry. ${error}`} onRetry={reload} /></Drawer>;
  if (!data) return <Drawer title="Enquiry" onClose={onClose}><SkeletonBlock lines={6} /></Drawer>;
  const e = data.enquiry;
  const { first, followUps } = splitMessage(e.message);
  const patch = (body: any, okMsg: string) => patchGuard(async () => {
    try { await adminApi.patch(`/enquiries/${id}`, body); toast(okMsg); await reload(); onChanged(); } catch (err: any) { toast(err.message || 'Could not save', true); }
  });
  const addNote = () => noteGuard(async () => {
    if (!note.trim()) return;
    try { await adminApi.post(`/enquiries/${id}/notes`, { body: note }); setNote(''); toast('Note added'); reload(); } catch (err: any) { toast(err.message || 'Could not add the note', true); }
  });
  const msg = `Hi ${e.name.split(' ')[0]}, this is the myartist.in team about your enquiry${e.artist_public_id ? ` for artist ${e.artist_public_id}` : ''}.`;

  const createBooking = () => bookGuard(async () => {
    try {
      const body: any = {};
      if (bf.artistId) body.artistId = bf.artistId;
      if (bf.amount) body.amount = Number(bf.amount);
      if (bf.commission) body.commissionAmount = Number(bf.commission);
      await adminApi.post(`/enquiries/${id}/booking`, body);
      toast('Booking created');
      setBooking(false);
      reload(); onChanged();
    } catch (err: any) { toast(err instanceof ApiError ? err.message : 'Could not create the booking', true); }
  });

  return (
    <Drawer title={e.ref} badge={<Pill s={e.status} />} onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a className="btn btn--wa btn--sm" href={waLink(e.phone, msg)} target="_blank" rel="noopener noreferrer">WhatsApp {e.name.split(' ')[0]}</a>
        <a className="btn btn--outline btn--sm" href={`tel:+91${e.phone}`}>Call {e.phone}</a>
      </div>

      <section className="dsec">
        <h3>Customer</h3>
        <div className="dcard"><dl className="kv">
          <dt>Name</dt><dd><strong>{e.name}</strong></dd>
          <dt>Phone</dt><dd>{e.phone}</dd>
          {e.email && <><dt>Email</dt><dd>{e.email}</dd></>}
          <dt>Received</dt><dd>{fmtDateTime(e.created_at)} <span className="muted">· {ago(e.created_at)}</span></dd>
          {e.page_url && <><dt>From page</dt><dd className="muted">{e.page_url}</dd></>}
        </dl></div>
      </section>

      <section className="dsec">
        <h3>Event</h3>
        <div className="dcard"><dl className="kv">
          <dt>Occasion</dt><dd>{e.occasion || '—'}</dd>
          <dt>City</dt><dd>{e.event_city || '—'}</dd>
          <dt>Date</dt><dd>{e.event_date ? fmtDate(e.event_date) : '—'}</dd>
        </dl></div>
      </section>

      <section className="dsec">
        <h3>Artist</h3>
        <div className="dcard">
          {e.artist_public_id ? (
            <dl className="kv">
              <dt>ID</dt><dd><span className="mono row-id">{e.artist_public_id}</span></dd>
              <dt>Name</dt><dd>{e.artist_name}</dd>
              {e.artist_headline && <><dt>Profile</dt><dd className="muted">{e.artist_headline}</dd></>}
              {e.artist_phone && <><dt>Phone</dt><dd>{e.artist_phone}</dd></>}
            </dl>
          ) : <p className="muted" style={{ fontSize: 14 }}>General enquiry. The visitor did not pick a specific artist.</p>}
        </div>
      </section>

      <section className="dsec">
        <h3>Message &amp; follow-ups</h3>
        {first || followUps.length ? (
          <div>
            {first ? <div className="dcard" style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{first}</div> : <p className="muted" style={{ fontSize: 14 }}>No message was added.</p>}
            {followUps.map((f, i) => <div className="followup" key={i}><small>Follow-up · {f.when}</small>{f.text.replace(/^Message:\s*/, '')}</div>)}
          </div>
        ) : <p className="muted" style={{ fontSize: 14 }}>The visitor did not add a message. If they submit again, the new details appear here as a follow-up (no duplicate enquiry is created).</p>}
      </section>

      <section className="dsec">
        <h3>Status {saving && <span className="saving">Saving…</span>}</h3>
        <div className="status-seg" role="group" aria-label="Enquiry status">
          {STATUSES.map((s) => <button key={s} type="button" className="chip chip--sm" aria-pressed={e.status === s} disabled={saving} onClick={() => e.status !== s && patch({ status: s }, `Status set to ${STATUS_LABEL[s]}`)}>{STATUS_LABEL[s]}</button>)}
        </div>
        <Field label="Handled by">
          <select className="select" value={e.assigned_to || ''} disabled={saving} onChange={(ev) => patch({ assignedTo: ev.target.value ? Number(ev.target.value) : null }, 'Owner updated')}>
            <option value="">Unassigned</option>
            {(admins?.admins || []).filter((a: any) => a.active).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      </section>

      <section className="dsec">
        <h3>Booking</h3>
        {data.bookings.length > 0 && <p className="muted" style={{ fontSize: 14 }}>{data.bookings.length} booking{data.bookings.length === 1 ? '' : 's'} created from this enquiry. Manage {data.bookings.length === 1 ? 'it' : 'them'} under Bookings.</p>}
        {!booking ? <div><button className="btn btn--outline btn--sm" onClick={() => setBooking(true)}>Create booking</button></div> : (
          <div className="dcard" style={{ display: 'grid', gap: 14 }}>
            {!e.artist_id && (
              <Field label="Artist" hint="Search by name or ID">
                <input className="input" value={bf.artistQuery} onChange={(ev) => setBf({ ...bf, artistQuery: ev.target.value, artistId: null })} placeholder="Search…" />
                {found.length > 0 && !bf.artistId && <div>{found.map((a) => <button key={a.id} type="button" className="opt" style={{ minHeight: 44, fontSize: 15 }} onClick={() => setBf({ ...bf, artistId: a.id, artistQuery: `${a.public_id} · ${a.stage_name || a.full_name}` })}>{a.public_id} · {a.stage_name || a.full_name}</button>)}</div>}
              </Field>
            )}
            <div className="form-grid">
              <Field label="Deal amount (₹)"><input className="input" inputMode="numeric" value={bf.amount} onChange={(ev) => setBf({ ...bf, amount: ev.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Our commission (₹)"><input className="input" inputMode="numeric" value={bf.commission} onChange={(ev) => setBf({ ...bf, commission: ev.target.value.replace(/\D/g, '') })} /></Field>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn--primary btn--sm" onClick={createBooking} disabled={booking_ || (!e.artist_id && !bf.artistId)}>{booking_ ? 'Creating…' : 'Confirm booking'}</button>
              <button className="btn btn--outline btn--sm" onClick={() => setBooking(false)} disabled={booking_}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section className="dsec">
        <h3>Admin notes</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="input" aria-label="New note" placeholder="Add a note for the team…" value={note} onChange={(ev) => setNote(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && addNote()} />
          <button className="btn btn--outline btn--sm" onClick={addNote} disabled={noting || !note.trim()}>{noting ? 'Adding…' : 'Add'}</button>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {data.notes.length === 0 && <p className="muted" style={{ fontSize: 14 }}>No notes yet.</p>}
          {data.notes.map((n: any) => <div className="note" key={n.id}>{n.body}<small>{n.admin_name} · {fmtDateTime(n.created_at)}</small></div>)}
        </div>
      </section>
    </Drawer>
  );
}

export default function Page() {
  return <Suspense fallback={<SkeletonBlock lines={4} />}><Inner /></Suspense>;
}
