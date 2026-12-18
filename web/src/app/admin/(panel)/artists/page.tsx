'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/client';
import { Empty, ErrorBox, Pager, Pill, SkeletonRows, useDebounced, useLoad } from '@/components/admin/ui';
import { BadgeCheckIcon, DownloadIcon, MicIcon, PlusIcon, SearchIcon, UploadIcon } from '@/components/admin/icons';

export default function Artists() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [verified, setVerified] = useState('');
  const [page, setPage] = useState(1);
  const { data: catalog } = useLoad(() => adminApi.get('/catalog'), []);
  const qs = new URLSearchParams({ q: dq, page: String(page), ...(status ? { status } : {}), ...(category ? { category } : {}), ...(city ? { city } : {}), ...(verified ? { verified } : {}) }).toString();
  const { data, loading, error, reload } = useLoad(() => adminApi.get(`/artists?${qs}`), [qs]);
  useEffect(() => setPage(1), [dq, status, category, city, verified]);
  const filtered = !!(dq || status || category || city || verified);
  const clear = () => { setQ(''); setStatus(''); setCategory(''); setCity(''); setVerified(''); };

  return (
    <>
      <div className="adm-title">
        <h1>Artists {data && <span className="count-chip">{data.total}</span>}</h1>
        <div className="adm-actions">
          <Link className="btn btn--outline btn--sm" href="/admin/artists/import"><UploadIcon size={16} /> Import Excel</Link>
          <a className="btn btn--outline btn--sm" href="/api/admin/artists/export.xlsx" download><DownloadIcon size={16} /> Export</a>
          <Link className="btn btn--primary btn--sm" href="/admin/artists/new"><PlusIcon size={16} /> Add artist</Link>
        </div>
      </div>
      <p className="adm-sub">Everything about an artist lives here, including private contact details that visitors never see.</p>

      <div className="toolbar">
        <div className="search-box"><SearchIcon size={18} /><input className="input" placeholder="Search name, phone, ID or headline" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search artists" /></div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Active &amp; pending</option><option value="active">Active</option><option value="pending">Pending</option><option value="inactive">Inactive</option><option value="archived">Archived</option><option value="all">All statuses</option></select>
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category"><option value="">All categories</option>{catalog?.categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="select" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City"><option value="">All cities</option>{catalog?.cities.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="select" value={verified} onChange={(e) => setVerified(e.target.value)} aria-label="Verified"><option value="">Verified: any</option><option value="1">Verified</option><option value="0">Not verified</option></select>
        {filtered && <button className="btn btn--outline btn--sm" onClick={clear}>Clear filters</button>}
      </div>

      {error && <ErrorBox message={`Could not load artists. ${error}`} onRetry={reload} />}

      <div className="tbl-wrap stack">
        <table className="tbl tbl--stack" style={{ minWidth: 760 }}>
          <thead><tr><th>ID</th><th>Artist</th><th>Phone</th><th>Location</th><th>Category</th><th className="num hide-md">Exp / events</th><th className="num">Rating</th><th className="num hide-md">Enq.</th><th>Status</th></tr></thead>
          <tbody>
            {loading && !data && <SkeletonRows rows={8} cols={9} />}
            {(data?.artists || []).map((a: any) => (
              <tr key={a.id} className="is-click" onClick={() => router.push(`/admin/artists/${a.id}`)} style={loading ? { opacity: .6 } : undefined}>
                <td data-label="ID" className="mono row-id nowrap">{a.public_id}</td>
                <td data-label="Artist"><div className="trunc"><strong>{a.stage_name || a.full_name}</strong>{a.verified ? <span className="verified-badge" title="Verified"><BadgeCheckIcon size={15} /></span> : null}</div><div className="sub trunc">{a.stage_name ? a.full_name : a.headline}</div></td>
                <td data-label="Phone" className="nowrap">{a.phone}</td>
                <td data-label="Location"><span className="trunc" style={{ display: 'block' }}>{a.city ? `${a.city}, ${a.state}` : '—'}</span></td>
                <td data-label="Category"><span className="trunc" style={{ display: 'block' }}>{a.categories || '—'}</span></td>
                <td data-label="Exp / events" className="num nowrap hide-md">{a.years_experience ?? '—'}y / {a.events_done ?? '—'}</td>
                <td data-label="Rating" className="num nowrap">{a.rating ? `★ ${a.rating} (${a.reviews})` : a.reviews ? `(${a.reviews})` : '—'}</td>
                <td data-label="Enquiries" className="num hide-md">{a.enquiries}</td>
                <td data-label="Status"><Pill s={a.status} /></td>
              </tr>
            ))}
            {!loading && !error && data?.artists.length === 0 && (
              <tr><td colSpan={9} className="cell-wide"><Empty icon={<MicIcon size={22} />} title={filtered ? 'No artists match these filters' : 'No artists yet'} hint={filtered ? 'Try a different search or clear the filters.' : 'Add your first artist, or import many at once from Excel.'}>
                {filtered ? <button className="btn btn--outline btn--sm" onClick={clear}>Clear filters</button> : <><Link className="btn btn--primary btn--sm" href="/admin/artists/new"><PlusIcon size={16} /> Add artist</Link><Link className="btn btn--outline btn--sm" href="/admin/artists/import"><UploadIcon size={16} /> Import Excel</Link></>}
              </Empty></td></tr>
            )}
          </tbody>
        </table>
      </div>
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </>
  );
}
