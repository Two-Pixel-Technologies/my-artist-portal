'use client';
import { useState } from 'react';
import Sheet from '@/components/Sheet';
import { adminApi } from '@/lib/client';
import { ago, Empty, ErrorBox, Field, fmtDate, Pill, SkeletonRows, useAdmin, useGuard, useLoad } from '@/components/admin/ui';
import { PlusIcon, ShieldIcon } from '@/components/admin/icons';
import { CloseIcon } from '@/lib/icons';

export default function Admins() {
  const { admin, toast } = useAdmin();
  const { data, loading, error, reload } = useLoad(() => adminApi.get('/admins'), []);
  const [saving, guard] = useGuard();
  const [toggling, toggleGuard] = useGuard();
  const [dlg, setDlg] = useState<{ mode: 'new' } | { mode: 'reset'; a: any } | null>(null);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');

  const submit = (e: React.FormEvent) => { e.preventDefault(); return guard(async () => {
    setErr('');
    try {
      if (dlg?.mode === 'new') { await adminApi.post('/admins', f); toast('Admin added'); }
      else if (dlg?.mode === 'reset') { await adminApi.patch(`/admins/${dlg.a.id}`, { password: f.password }); toast('Password reset. They are signed out.'); }
      setDlg(null); setF({ name: '', email: '', password: '' }); reload();
    } catch (e2: any) { setErr(e2.message); }
  }); };
  const toggle = (a: any) => toggleGuard(async () => {
    if (a.active && !confirm(`Deactivate ${a.name}? They will be signed out immediately.`)) return;
    try { await adminApi.patch(`/admins/${a.id}`, { active: !a.active }); toast(a.active ? 'Deactivated' : 'Reactivated'); reload(); }
    catch (e: any) { toast(e.message, true); }
  });

  return (
    <>
      <div className="adm-title"><h1>Admins</h1><button className="btn btn--primary btn--sm" onClick={() => { setF({ name: '', email: '', password: '' }); setErr(''); setDlg({ mode: 'new' }); }}><PlusIcon size={16} /> Add admin</button></div>
      <p className="adm-sub">Any admin can add or deactivate other admins. Sign in with email and password. Deactivated admins are signed out immediately.</p>
      {error && <ErrorBox message={`Could not load admins. ${error}`} onRetry={reload} />}
      <div className="tbl-wrap stack">
        <table className="tbl tbl--stack" style={{ minWidth: 760 }}>
          <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Last sign-in</th><th>Added</th><th></th></tr></thead>
          <tbody>
            {loading && !data && <SkeletonRows rows={3} cols={6} />}
            {(data?.admins || []).map((a: any) => (
              <tr key={a.id}>
                <td data-label="Name"><strong>{a.name}</strong>{a.id === admin.id && <span className="pill pill--plain" style={{ marginLeft: 8 }}>You</span>}</td>
                <td data-label="Email" style={{ overflowWrap: 'anywhere' }}>{a.email}</td>
                <td data-label="Status">{a.active ? <Pill s="active" /> : <span className="pill pill--archived">Deactivated</span>}</td>
                <td data-label="Last sign-in">{a.last_login_at ? ago(a.last_login_at) : 'Never'}</td>
                <td data-label="Added">{fmtDate(a.created_at)}</td>
                <td data-label="" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn btn--outline btn--sm" onClick={() => { setF({ name: '', email: '', password: '' }); setErr(''); setDlg({ mode: 'reset', a }); }}>Reset password</button>{' '}
                  {a.id !== admin.id && <button className={`btn btn--outline btn--sm${a.active ? ' btn--danger' : ''}`} disabled={toggling} onClick={() => toggle(a)}>{a.active ? 'Deactivate' : 'Reactivate'}</button>}
                </td>
              </tr>
            ))}
            {!loading && !error && data?.admins.length === 0 && <tr><td colSpan={6} className="cell-wide"><Empty icon={<ShieldIcon size={22} />} title="No admins" /></td></tr>}
          </tbody>
        </table>
      </div>

      {dlg && (
        <Sheet label="Admin" onClose={() => setDlg(null)}>
          <form onSubmit={submit} style={{ display: 'contents' }}>
            <div className="sheet__head"><h2 className="sheet__title">{dlg.mode === 'new' ? 'Add admin' : `Reset password · ${dlg.a.name}`}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={() => setDlg(null)}><CloseIcon /></button></div>
            <div className="sheet__body" style={{ display: 'grid', gap: 14, alignContent: 'start', paddingBottom: 16 }}>
              {dlg.mode === 'new' && <><Field label="Name" required><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email" required><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></>}
              <Field required label={dlg.mode === 'new' ? 'Temporary password' : 'New password'} hint="At least 10 characters. Share it securely; they can change it in Settings."><input className="input" type="text" required minLength={10} autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
              {err && <p className="form-error" role="alert">{err}</p>}
            </div>
            <div className="sheet__foot"><button className="btn btn--primary btn--block" disabled={saving}>{saving ? 'Saving…' : dlg.mode === 'new' ? 'Add admin' : 'Reset password'}</button></div>
          </form>
        </Sheet>
      )}
    </>
  );
}
