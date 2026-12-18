// Shared server-side logic for the artist discovery page. Used by `/` and by the
// `/artists/<category>[/<city>]` SEO landing routes so both behave identically.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Explorer from '@/components/Explorer';
import { SITE_URL, serverGet, type ArtistList, type Facets } from '@/lib/api';
import { describe, emptyFilters, parseFilters, toApiQuery, toUrl } from '@/lib/filters';

export type DiscoverProps = {
  params?: Promise<{ seo?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const HOME_TITLE = "myartist.in | India's marketplace for event artists";

async function load(props: DiscoverProps) {
  const [p, sp] = await Promise.all([props.params ?? Promise.resolve({} as { seo?: string[] }), props.searchParams]);
  const seo = p.seo;
  const filters = parseFilters(seo, sp);
  const facets = await serverGet<Facets>('/api/public/filters', 60);
  const validCat = filters.category.every((s) => facets.categories.some((c) => c.slug === s));
  const validCity = !filters.city || facets.cities.some((c) => c.slug === filters.city);
  if ((seo && seo.length > 2) || !validCat || !validCity) notFound();
  return { filters, facets };
}

export async function discoverMetadata(props: DiscoverProps): Promise<Metadata> {
  const { filters, facets } = await load(props);
  const d = describe(filters, facets);
  // The canonical URL only carries the category and city dimensions. The unfiltered list is `/`.
  const canonical = toUrl({ ...emptyFilters, category: filters.category.length === 1 ? filters.category : [], city: filters.city });
  // Only category/city combinations are indexable landing pages; every other filter combination is a duplicate view.
  const duplicate = !!(filters.q || filters.occasion.length || filters.language.length || filters.minYears != null || filters.minRating != null || filters.sort !== 'top' || filters.state || filters.category.length > 1);
  const title = d.filtered ? `${d.heading} | myartist.in` : HOME_TITLE;
  return {
    title,
    description: d.description,
    alternates: { canonical },
    robots: duplicate ? { index: false, follow: true } : undefined,
    openGraph: { title: d.filtered ? d.heading : HOME_TITLE, description: d.description, url: `${SITE_URL}${canonical}` },
  };
}

export async function DiscoverPage(props: DiscoverProps) {
  const { filters, facets } = await load(props);
  const list = await serverGet<ArtistList>(`/api/public/artists?${toApiQuery(filters)}`, 30);
  const d = describe(filters, facets);
  const key = toUrl(filters);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: d.heading,
    description: d.description,
    url: `${SITE_URL}${key}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: list.total,
      itemListElement: list.artists.slice(0, 12).map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.headline })),
    },
  };

  return (
    <div className="container">
      <header className="page-head">
        {d.filtered && (
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">All artists</Link>
            {d.categoryName && <> / <span>{d.categoryName}</span></>}
          </nav>
        )}
        <p className="eyebrow">Artists</p>
        {d.filtered ? (
          <h1>{d.heading}</h1>
        ) : (
          <h1>
            Discover The Right Artist For Your <span className="hl">Event.</span>
          </h1>
        )}
        <p className="page-head__sub">
          {d.filtered
            ? `${list.total} vetted ${list.total === 1 ? 'artist' : 'artists'}. Names and photos are shared when you enquire.`
            : 'Browse verified artists. Enquire to unlock their details.'}
        </p>
      </header>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Explorer initial={list} facets={facets} filters={filters} />
    </div>
  );
}
