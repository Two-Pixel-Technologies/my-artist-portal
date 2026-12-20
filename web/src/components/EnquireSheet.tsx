'use client';
import { useRef, useState } from 'react';
import type { Artist } from '@/lib/api';
import { CheckIcon, CloseIcon, LockIcon, WhatsAppIcon } from '@/lib/icons';
import { request, ApiError } from '@/lib/client';
import { NETWORK_ERROR, eventDateProblem, nameProblem, phoneProblem, todayIST } from '@/lib/validate';
import Sheet from './Sheet';

const OCCASIONS = ['Wedding', 'Corporate', 'Birthday', 'College fest', 'Religious', 'Cultural', 'Private party'];

export default function EnquireSheet({ artist, defaultCity, onClose }: { artist: Artist | null; defaultCity?: string; onClose: () => void }) {
  const [form, setForm] = useState({ name: '', phone: '', eventDate: '', eventCity: defaultCity || '', occasion: '', message: '', consent: false, website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const today = todayIST();
  const sending = useRef(false); // blocks a second submit while the first request is in flight

  // One place for every rule, so a field can be re-checked on its own as soon as it is edited.
  const problem = (k: string, f = form): string | null => {
    switch (k) {
      case 'name': return nameProblem(f.name, 80);
      case 'phone': return phoneProblem(f.phone);
      case 'eventDate': return eventDateProblem(f.eventDate);
      case 'consent': return f.consent ? null : 'Please tick the box to agree to be contacted';
      default: return null;
    }
  };
  const FIELD_IDS: Record<string, string> = { name: 'enq-name', phone: 'enq-phone', eventDate: 'enq-date', consent: 'enq-consent' };
  // After a first failed attempt the error follows the field: it updates or disappears as the value is corrected.
  const change = (k: string, v: any) => {
    const next = { ...form, [k]: v };
    set(k, v);
    if (errors[k] !== undefined) {
      const p = problem(k, next);
      setErrors((e) => { const n = { ...e }; if (p) n[k] = p; else delete n[k]; return n; });
    }
    if (formError) setFormError('');
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    const errs: Record<string, string> = {};
    for (const k of ['name', 'phone', 'eventDate', 'consent']) {
      const p = problem(k);
      if (p) errs[k] = p;
    }
    setErrors(errs);
    const firstBad = Object.keys(FIELD_IDS).find((k) => errs[k]);
    if (firstBad) {
      setFormError('');
      document.getElementById(FIELD_IDS[firstBad])?.focus();
      return;
    }
    sending.current = true;
    setBusy(true);
    setFormError('');
    try {
      const res = await request<{ ref: string }>('POST', '/api/public/enquiries', {
        name: form.name.trim(),
        phone: form.phone,
        eventDate: form.eventDate || null,
        eventCity: form.eventCity || null,
        occasion: form.occasion || null,
        message: form.message || null,
        artistId: artist?.id ?? null,
        consent: true,
        website: form.website,
        pageUrl: (window.location.pathname + window.location.search).slice(0, 300),
      });
      setDone(res.ref);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setFormError('Too many requests. Please try again in a little while, or message us on WhatsApp.');
      else if (err instanceof ApiError) setFormError(err.status >= 500 ? 'Something went wrong on our side. Please try again in a moment, or message us on WhatsApp.' : err.message);
      else setFormError(NETWORK_ERROR);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Sheet onClose={onClose} label="Enquiry sent">
        <div className="sheet__body" style={{ textAlign: 'center', padding: '36px 24px 8px', display: 'grid', gap: 14, justifyItems: 'center' }}>
          <div className="big-check"><CheckIcon size={34} /></div>
          <h2 className="sheet__title" style={{ fontSize: 26 }}>We&apos;ve got your enquiry.</h2>
          <p className="muted" style={{ maxWidth: 320 }}>Our team will message you on WhatsApp or call with the artist&apos;s details and a few more options.</p>
          {artist && <div className="chip chip--sm" style={{ minHeight: 40 }}>Artist <span className="mono" style={{ color: 'var(--orange-2)' }}>{artist.id}</span></div>}
        </div>
        <div className="sheet__foot">
          <button className="btn btn--primary btn--block" onClick={onClose}>Keep browsing artists</button>
          <a className="btn btn--outline btn--block" href={artist ? `/go/wa?a=${artist.id}` : '/go/wa'} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Chat with us on WhatsApp</a>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose} label="Enquire about this artist">
      <form onSubmit={submit} noValidate aria-busy={busy} style={{ display: 'contents' }}>
        <div className="sheet__head">
          <h2 className="sheet__title" style={{ fontSize: 20 }}>{artist ? 'Enquire about this artist' : 'Tell us about your event'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><CloseIcon /></button>
        </div>
        <div className="sheet__body" style={{ display: 'grid', gap: 16, alignContent: 'start', paddingBottom: 16 }}>
          {artist && (
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 10, background: 'var(--bg-alt)', border: '1px solid var(--border)', borderRadius: 12 }}>
              <div className="card__img" style={{ width: 56, height: 56, flex: '0 0 56px', borderRadius: 8 }}>
                {artist.photo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={artist.photo} alt="" width={56} height={56} />}
                <span className="lock"><LockIcon size={16} /></span>
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="mono" style={{ fontSize: 12, color: 'var(--orange-2)', letterSpacing: '.04em' }}>{artist.id}</div>
                <div style={{ fontSize: 14, marginTop: 3, lineHeight: 1.3 }}>{artist.headline}{artist.city ? ` · ${artist.city}` : ''}</div>
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="enq-name">Your name <span className="req" aria-hidden="true">*</span><span className="sr-only"> (required)</span></label>
            <input id="enq-name" className={`input${errors.name ? ' is-error' : ''}`} autoComplete="name" maxLength={80} required aria-required="true" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'enq-name-err' : undefined} value={form.name} onChange={(e) => change('name', e.target.value)} />
            {errors.name && <span className="form-error" id="enq-name-err" role="alert">{errors.name}</span>}
          </div>

          <div className="field">
            <label htmlFor="enq-phone">WhatsApp number <span className="req" aria-hidden="true">*</span><span className="sr-only"> (required)</span></label>
            <div className={`input input--phone${errors.phone ? ' is-error' : ''}`}>
              <span>+91</span>
              <input id="enq-phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={20} required aria-required="true" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'enq-phone-err' : undefined} value={form.phone} onChange={(e) => change('phone', e.target.value)} />
            </div>
            {errors.phone && <span className="form-error" id="enq-phone-err" role="alert">{errors.phone}</span>}
          </div>

          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
            <div className="field">
              <label htmlFor="enq-date">Event date <span className="hint">(optional)</span></label>
              <input id="enq-date" type="date" min={today} className={`input${errors.eventDate ? ' is-error' : ''}`} aria-invalid={!!errors.eventDate} aria-describedby={errors.eventDate ? 'enq-date-err' : undefined} value={form.eventDate} onChange={(e) => change('eventDate', e.target.value)} />
              {errors.eventDate && <span className="form-error" id="enq-date-err" role="alert">{errors.eventDate}</span>}
            </div>
            <div className="field">
              <label htmlFor="enq-city">Event city <span className="hint">(optional)</span></label>
              <input id="enq-city" className="input" autoComplete="address-level2" maxLength={80} value={form.eventCity} onChange={(e) => set('eventCity', e.target.value)} />
            </div>
          </div>

          <div className="field">
            <span className="label">Occasion <span className="hint">(optional)</span></span>
            <div className="chips" role="group" aria-label="Occasion">
              {OCCASIONS.map((o) => {
                const on = form.occasion === o;
                return (
                  <button type="button" key={o} className="chip chip--sm" aria-pressed={on} onClick={() => set('occasion', on ? '' : o)}>{o}</button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="enq-msg">Anything we should know <span className="hint">(optional)</span></label>
            <textarea id="enq-msg" className="textarea" rows={2} maxLength={1000} placeholder="Guests, venue, timing, language…" value={form.message} onChange={(e) => set('message', e.target.value)} />
          </div>

          <div className="hp" aria-hidden="true">
            <label>Leave this empty <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website', e.target.value)} /></label>
          </div>

          <label className="check">
            <input id="enq-consent" type="checkbox" required aria-required="true" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'enq-consent-err' : undefined} checked={form.consent} onChange={(e) => change('consent', e.target.checked)} />
            <span>I agree to be contacted by myartist.in on WhatsApp or phone about this enquiry. <span className="req" aria-hidden="true">*</span>{errors.consent && <><br /><span className="form-error" id="enq-consent-err" role="alert">{errors.consent}</span></>}</span>
          </label>
          <p className="form-note" style={{ margin: 0 }}><span className="req" aria-hidden="true">*</span> Required</p>
          {formError && <p className="form-error" role="alert">{formError}</p>}
        </div>
        <div className="sheet__foot">
          <button className="btn btn--primary btn--block" type="submit" disabled={busy} aria-disabled={busy}>{busy ? 'Sending…' : 'Send enquiry'}</button>
          <p className="form-note" style={{ textAlign: 'center' }}>Our team will reach you on WhatsApp or call with the artist&apos;s details and other options.</p>
        </div>
      </form>
    </Sheet>
  );
}
