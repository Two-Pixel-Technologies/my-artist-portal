'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import type { Artist, ArtistList, Facets } from '@/lib/api';
import { activeFilterCount, emptyFilters, toApiQuery, toUrl, type Filters } from '@/lib/filters';
import { ChevronDown, SearchIcon, SlidersIcon } from '@/lib/icons';
import ArtistCard from './ArtistCard';
import EnquireSheet from './EnquireSheet';
import SortMenu from './SortMenu';
import FilterSheet, { emptyText, ROWS, valueText, type PickerKey } from './FilterSheet';

const SORTS = [
  { value: 'top', label: 'Top rated' },
  { value: 'experience', label: 'Most experienced' },
  { value: 'events', label: 'Most events' },
  { value: 'new', label: 'Newest' },
];

export default function Explorer({ initial, facets, filters: urlFilters }: { initial: ArtistList; facets: Facets; filters: Filters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // the selection shows instantly; it settles to the URL's value when the navigation finishes (or is reverted if it fails)
  const [filters, showFilters] = useOptimistic(urlFilters);
  const [items, setItems] = useState<Artist[]>(initial.artists);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [q, setQ] = useState(urlFilters.q);
  const [sheet, setSheet] = useState<{ start: PickerKey | null } | null>(null);
  const [enquire, setEnquire] = useState<{ artist: Artist | null } | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const typing = useRef(false); // true while consecutive search edits should share one history entry
  const lastQ = useRef(urlFilters.q);
  const moreCtl = useRef<AbortController | undefined>(undefined);

  // a navigation (filter, sort, search, Back/Forward) delivers a new first page: restart the list from it
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial.artists);
    setPage(initial.page);
    setHasMore(initial.hasMore);
    setMoreError(false);
    moreCtl.current?.abort();
    setLoadingMore(false);
  }
  // Back/Forward (or "Clear") changed the query from outside the box: follow it, but never overwrite what is being typed
  useEffect(() => {
    if (urlFilters.q !== lastQ.current) { lastQ.current = urlFilters.q; setQ(urlFilters.q); }
  }, [urlFilters.q]);
  useEffect(() => () => { clearTimeout(searchTimer.current); moreCtl.current?.abort(); }, []);

  const go = (f: Filters, replace = false) => {
    startTransition(() => {
      showFilters(f);
      const url = toUrl(f);
      if (replace) router.replace(url, { scroll: false }); else router.push(url, { scroll: false });
    });
  };
  const apply = (f: Filters) => {
    clearTimeout(searchTimer.current);
    typing.current = false;
    setSheet(null);
    go(f);
  };
  const submitSearch = (value: string, immediate: boolean) => {
    clearTimeout(searchTimer.current);
    const run = () => {
      const next = value.trim();
      if (next === lastQ.current) return;
      lastQ.current = next;
      // the first edit of a search adds one history entry; further edits refine it, so Back leaves the search in one step
      go({ ...filters, q: next }, typing.current);
      typing.current = next !== '';
    };
    if (immediate) run(); else searchTimer.current = setTimeout(run, 320);
  };
  const count = activeFilterCount(filters);
  const cityName = filters.city ? facets.cities.find((c) => c.slug === filters.city)?.name : undefined;

  async function more() {
    if (loadingMore) return;
    moreCtl.current?.abort();
    const ctl = (moreCtl.current = new AbortController());
    setLoadingMore(true);
    setMoreError(false);
    try {
      const res = await fetch(`/api/public/artists?${toApiQuery(urlFilters, { page: String(page + 1) })}`, { signal: ctl.signal });
      if (!res.ok) throw new Error(String(res.status));
      const j: ArtistList = await res.json();
      setItems((cur) => [...cur, ...j.artists.filter((a) => !cur.some((c) => c.id === a.id))]);
      setPage(j.page);
      setHasMore(j.hasMore);
      setLoadingMore(false);
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setMoreError(true);
      setLoadingMore(false);
    }
  }

  const chips: { key: PickerKey; label: string }[] = [
    { key: 'category', label: 'Type' }, { key: 'city', label: 'City' }, { key: 'occasion', label: 'Occasion' },
    { key: 'language', label: 'Language' }, { key: 'experience', label: 'Experience' }, { key: 'rating', label: 'Rating' },
  ];

  return (
    <>
      <div className="explorer">
        <aside className="rail" aria-label="Filters">
          <div className="rail__title"><span>Filters</span>{count > 0 && <button className="link" style={{ fontSize: 13 }} onClick={() => apply({ ...emptyFilters, q: filters.q, sort: filters.sort })}>Clear all</button>}</div>
          <div className="rail__group">
            <div className="rail__label">Type of artist</div>
            {facets.categories.filter((c) => c.count > 0).map((c) => (
              <label key={c.slug} className={`rail__check${filters.category.includes(c.slug) ? ' is-on' : ''}`}>
                <input type="checkbox" checked={filters.category.includes(c.slug)} onChange={() => apply({ ...filters, category: filters.category.includes(c.slug) ? filters.category.filter((s) => s !== c.slug) : [...filters.category, c.slug] })} />
                {c.name}
              </label>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {ROWS.filter((r) => r.key !== 'category').map((r) => {
              const v = valueText(r.key, filters, facets);
              return (
                <button key={r.key} className={`rail__row${v ? ' is-set' : ''}`} onClick={() => setSheet({ start: r.key })}>
                  <span><small>{r.label}</small><span className={`v${v ? '' : ' is-empty'}`}>{v || emptyText(r.key)}</span></span>
                  <ChevronDown />
                </button>
              );
            })}
          </div>
        </aside>

        <section>
          <div className="toolbar">
          <form className="searchbar" role="search" onSubmit={(e) => { e.preventDefault(); submitSearch(q, true); }}>
              <label className="search">
                <SearchIcon />
                <span className="sr-only">Search artists</span>
                <input type="search" placeholder="Search by artist, category, skill or location..." value={q} onChange={(e) => { setQ(e.target.value); submitSearch(e.target.value, false); }} enterKeyHint="search" autoComplete="off" />
              </label>
              <button type="button" className="filter-btn" aria-label={count ? `All filters, ${count} applied` : 'All filters'} onClick={() => setSheet({ start: null })}>
                <SlidersIcon size={22} />
                {count > 0 && <span className="badge-count">{count}</span>}
              </button>
            </form>
        <div className="chip-scroll" role="group" aria-label="Quick filters">
          {chips.map((c) => {
            const v = valueText(c.key, filters, facets);
            return (
              <button key={c.key} className={`chip${v ? ' is-active' : ''}`} onClick={() => setSheet({ start: c.key })}>
                {v ? (v.length > 18 ? `${v.slice(0, 16)}…` : v) : c.label}
                <ChevronDown />
              </button>
            );
          })}
        </div>
          <div className="results-bar">
            <span className="results-count" aria-live="polite"><b>{initial.total}</b> artist{initial.total === 1 ? '' : 's'}</span>
            <SortMenu value={filters.sort} options={SORTS} onChange={(v) => apply({ ...filters, sort: v })} />
          </div>
          </div>

          {items.length === 0 ? (
            <div className="empty">
              <h2>No artists match these filters</h2>
              <p>Try widening your search, or tell us about your event and we&apos;ll shortlist artists for you.</p>
              <div className="hero__cta" style={{ marginTop: 0, justifyContent: 'center' }}>
                {count > 0 && <button className="btn btn--outline" onClick={() => apply({ ...emptyFilters, sort: filters.sort })}>Clear filters</button>}
                <button className="btn btn--primary" onClick={() => setEnquire({ artist: null })}>Tell us what you need</button>
              </div>
            </div>
          ) : (
            <div className={`grid${pending ? ' skeleton' : ''}`} aria-busy={pending}>
              {items.map((a) => <ArtistCard key={a.id} artist={a} onEnquire={(x) => setEnquire({ artist: x })} />)}
            </div>
          )}

          {hasMore && (
            <div className="more">
              {moreError && <p className="more__err" role="alert">Couldn&apos;t load more artists. Please try again.</p>}
              <button className="btn btn--outline" onClick={more} disabled={loadingMore}>{loadingMore ? 'Loading…' : moreError ? 'Try again' : 'Show more artists'}</button>
            </div>
          )}
        </section>
      </div>

      {sheet && <FilterSheet facets={facets} filters={filters} total={initial.total} startAt={sheet.start} onApply={apply} onClose={() => setSheet(null)} />}
      {enquire && <EnquireSheet artist={enquire.artist} defaultCity={cityName} onClose={() => setEnquire(null)} />}
    </>
  );
}
