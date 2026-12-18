'use client';
import type { Artist } from '@/lib/api';
import { LockIcon, PinIcon, ShieldIcon, WhatsAppBrandIcon } from '@/lib/icons';

const MAX_LANGS = 4;

export default function ArtistCard({ artist, onEnquire }: { artist: Artist; onEnquire: (a: Artist) => void }) {
  const a = artist;
  const place = [a.city, a.state].filter(Boolean).join(', ');
  const rated = !!a.rating;
  const langs = a.languages.slice(0, MAX_LANGS);
  const moreLangs = a.languages.length - langs.length;
  return (
    <article className="card" aria-label={`${a.category || 'Artist'} ${a.id}`}>
      <div className="card__head">
        <span className="card__cat">{a.category || 'Artist'}</span>
        {a.verified && <span className="verified"><ShieldIcon /> Verified</span>}
      </div>

      <div className="card__top">
        <div className="card__photo">
          <div className="card__img">
            {a.photo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.photo} alt="" width={72} height={72} loading="lazy" decoding="async" />}
            <span className="lock"><LockIcon size={14} /></span>
          </div>
          <span className="card__id">{a.id}</span>
        </div>
        <div className="card__info">
          <h3 className="card__title" title={a.headline}>{a.headline}</h3>
          {place && <div className="card__city"><PinIcon size={14} /><span>{place}</span></div>}
        </div>
      </div>

      <div className="stats">
        <div>
          {rated ? (
            <>
              <b className="star">★ {a.rating!.avg.toFixed(1)}</b>
              <span>{a.rating!.count} reviews</span>
            </>
          ) : (
            <>
              <b>New</b>
              <span>{a.reviewCount > 0 ? `${a.reviewCount} review${a.reviewCount > 1 ? 's' : ''}` : 'Just joined'}</span>
            </>
          )}
        </div>
        <div><b>{a.experience || '—'}</b><span>Experience</span></div>
        <div><b>{a.events || '—'}</b><span>Events done</span></div>
      </div>

      {a.languages.length > 0 && (
        <ul className="card__langs" aria-label="Languages" title={a.languages.join(', ')}>
          {langs.map((l) => <li key={l}>{l}</li>)}
          {moreLangs > 0 && <li className="card__langs-more">+{moreLangs}</li>}
        </ul>
      )}

      <div className="card__actions">
        <a className="btn btn--wa" href={`/go/wa?a=${a.id}`} target="_blank" rel="noopener noreferrer" aria-label={`Ask about artist ${a.id} on WhatsApp`}>
          <WhatsAppBrandIcon /> WhatsApp
        </a>
        <button className="btn btn--primary" onClick={() => onEnquire(a)}>Enquire for details</button>
      </div>
    </article>
  );
}
