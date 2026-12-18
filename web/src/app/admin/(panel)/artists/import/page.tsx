'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { adminApi, ApiError, request } from '@/lib/client';
import { Empty, useAdmin } from '@/components/admin/ui';
import { CheckCircleIcon, DownloadIcon, FileSpreadsheetIcon, UploadIcon } from '@/components/admin/icons';

const MAX_BYTES = 10 * 1024 * 1024; // the server rejects larger files too
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export default function ImportPage() {
  const { toast } = useAdmin();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [onDup, setOnDup] = useState<'skip' | 'update'>('skip');
  const [fileName, setFileName] = useState('');
  const [over, setOver] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function problemWith(file: File) {
    if (!/\.xlsx$/i.test(file.name) || (file.type && file.type !== XLSX_TYPE && file.type !== 'application/octet-stream')) return 'Please choose an Excel (.xlsx) file. Older .xls and .csv files are not supported. Use the template above.';
    if (file.size === 0) return 'That file is empty.';
    if (file.size > MAX_BYTES) return `That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is 10 MB.`;
    return '';
  }

  async function pick(file: File) {
    if (checking || busy) return;
    setError(''); setPreview(null); setResult(null); setConfirming(false); setFileName(file.name);
    const bad = problemWith(file);
    if (bad) { setError(bad); return; }
    setChecking(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      setPreview(await request('POST', '/api/admin/artists/import/preview', fd));
    } catch (e: any) { setError(e instanceof ApiError ? e.message : 'Upload failed. Please try again.'); }
    finally { setChecking(false); }
  }

  async function commit() {
    if (busy) return;
    setBusy(true);
    try { setResult(await adminApi.post(`/artists/import/${preview.batchId}/commit`, { onDuplicate: onDup })); setPreview(null); setConfirming(false); toast('Import finished'); }
    catch (e: any) { setError(e.message || 'Import failed'); setConfirming(false); }
    finally { setBusy(false); }
  }

  const s = preview?.summary;
  const toUpdate = s ? (onDup === 'update' ? s.duplicates : 0) : 0;
  const toCreate = s ? s.valid - s.duplicates : 0;

  return (
    <>
      <div className="adm-title"><h1>Import artists from Excel</h1><Link className="btn btn--outline btn--sm" href="/admin/artists">Back to artists</Link></div>
      <p className="adm-sub">Add many artists in one go. You will see a full preview and any problems before anything is saved.</p>

      <section className="panel">
        <h2><span className="steps-h"><span className="n">1</span> Get the template</span></h2>
        <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>It has every field, tips on each column, and a Lookups sheet with the exact category and city names. Phone number is the unique key.</p>
        <a className="btn btn--outline btn--sm" href="/api/admin/artists/template.xlsx" download><DownloadIcon size={16} /> Download template (.xlsx)</a>
      </section>

      <section className="panel">
        <h2><span className="steps-h"><span className="n">2</span> Upload your file</span></h2>
        <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ''; }} />
        <div
          className={`drop${over ? ' is-over' : ''}`} role="button" tabIndex={0} aria-label="Choose an Excel file to import" aria-busy={checking}
          onClick={() => !checking && fileRef.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), !checking && fileRef.current?.click())}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) pick(f); }}
        >
          <span className="drop__ic"><UploadIcon size={22} /></span>
          <strong>{checking ? 'Checking your file…' : 'Drop your .xlsx file here, or click to choose'}</strong>
          <small>{fileName ? <><FileSpreadsheetIcon size={14} /> {fileName}</> : 'Excel (.xlsx) only, up to 10 MB'}</small>
        </div>
        <p className="form-note" style={{ marginTop: 12 }}>Nothing is saved yet. You will see a preview first.</p>
        {error && <p className="form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
      </section>

      {preview && (
        <section className="panel">
          <h2><span className="steps-h"><span className="n">3</span> Review &amp; import</span></h2>
          <div className="stat-grid" style={{ marginBottom: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div className="stat"><b style={{ color: 'var(--green)' }}>{s.valid}</b><span>Valid rows, ready to import</span></div>
            <div className={`stat${s.errors ? ' is-hot' : ''}`}><b>{s.errors}</b><span>Rejected rows (will be skipped)</span></div>
            <div className="stat"><b>{s.duplicates}</b><span>Already exist (same phone)</span></div>
          </div>
          {s.newCities.length > 0 && <p className="muted" style={{ fontSize: 14, marginBottom: 12 }}>New cities that will be created: {s.newCities.join('; ')}</p>}
          {preview.unknownHeaders?.length > 0 && <p className="muted" style={{ fontSize: 14, marginBottom: 12 }}>Ignored columns: {preview.unknownHeaders.join(', ')}</p>}

          {preview.errors.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 14, marginBottom: 8, color: 'var(--red)' }}>Rejected rows: fix these in Excel and upload again</h3>
              <div className="tbl-wrap stack">
                <table className="tbl tbl--stack"><thead><tr><th>Row</th><th>Name</th><th>Why it was rejected</th></tr></thead>
                  <tbody>{preview.errors.map((e: any) => <tr key={e.row}><td data-label="Row">{e.row}</td><td data-label="Name">{e.name || '—'}</td><td data-label="Reason" className="cell-wide" style={{ color: 'var(--red)' }}>{e.problems.join(' · ')}</td></tr>)}</tbody></table>
              </div>
            </div>
          )}

          {s.duplicates > 0 && (
            <div className="field" style={{ maxWidth: 440, marginBottom: 16 }}>
              <label htmlFor="ondup">When a phone number already exists</label>
              <select id="ondup" className="select" value={onDup} onChange={(e) => setOnDup(e.target.value as any)}>
                <option value="skip">Skip it (keep the current profile)</option>
                <option value="update">Update it with the spreadsheet values</option>
              </select>
              {onDup === 'update' && <span className="hint">Updating replaces all profile fields with the sheet&apos;s values. Photos are kept.</span>}
            </div>
          )}

          {preview.preview.length > 0 && (
            <div className="tbl-wrap stack" style={{ marginBottom: 16 }}>
              <table className="tbl tbl--stack"><thead><tr><th>Row</th><th>Name</th><th>Phone</th><th>City</th><th>Headline</th><th>Result</th></tr></thead>
                <tbody>{preview.preview.map((r: any) => <tr key={r.row}><td data-label="Row">{r.row}</td><td data-label="Name">{r.fullName}</td><td data-label="Phone">{r.phone}</td><td data-label="City">{r.city}</td><td data-label="Headline"><span className="trunc" style={{ display: 'block' }}>{r.headline || <span className="muted">—</span>}</span></td><td data-label="Result">{r.duplicateOf ? <span className="pill pill--pending">Exists: {r.duplicateOf}</span> : <span className="pill pill--active">New</span>}</td></tr>)}</tbody></table>
            </div>
          )}
          {s.valid > preview.preview.length && <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>Showing the first {preview.preview.length} of {s.valid} valid rows.</p>}

          {s.valid === 0 ? <Empty icon={<FileSpreadsheetIcon size={22} />} title="Nothing to import" hint="Every row had a problem. Fix them in Excel and upload the file again." /> : !confirming ? (
            <button className="btn btn--primary" onClick={() => setConfirming(true)} disabled={busy}>Import {s.valid} artist{s.valid === 1 ? '' : 's'}…</button>
          ) : (
            <div className="confirm-box" role="alertdialog" aria-label="Confirm import">
              <p><strong>Ready to save these artists?</strong> This will create <strong>{toCreate}</strong> new artist{toCreate === 1 ? '' : 's'}{s.duplicates > 0 ? <>, {onDup === 'update' ? <>update <strong>{toUpdate}</strong> existing</> : <>skip <strong>{s.duplicates}</strong> that already exist</>}</> : null}.{s.errors > 0 ? <> The {s.errors} rejected row{s.errors === 1 ? '' : 's'} will be left out.</> : null} This file can only be imported once.</p>
              <div className="row">
                <button className="btn btn--primary" onClick={commit} disabled={busy}>{busy ? 'Importing…' : 'Yes, import now'}</button>
                <button className="btn btn--outline" onClick={() => setConfirming(false)} disabled={busy}>Cancel</button>
              </div>
            </div>
          )}
        </section>
      )}

      {result && (
        <section className="panel">
          <h2><span className="steps-h" style={{ color: 'var(--green)' }}><CheckCircleIcon size={18} /> Import complete</span></h2>
          <p>Created <strong>{result.created}</strong>, updated <strong>{result.updated}</strong>, skipped <strong>{result.skipped}</strong>{result.failed.length ? <>, failed <strong style={{ color: 'var(--red)' }}>{result.failed.length}</strong></> : null}.</p>
          {result.failed.length > 0 && <ul style={{ margin: '10px 0', color: 'var(--red)', fontSize: 14 }}>{result.failed.map((f: any) => <li key={f.row}>Row {f.row} ({f.name}): {f.error}</li>)}</ul>}
          <p className="muted" style={{ marginTop: 10, fontSize: 14 }}>Imported artists are Active unless the Status column said otherwise. Next, open each artist to upload a photo.</p>
          <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn btn--primary btn--sm" href="/admin/artists">View artists</Link><button className="btn btn--outline btn--sm" onClick={() => { setResult(null); setFileName(''); }}>Import another file</button></div>
        </section>
      )}
    </>
  );
}
