import type { Metadata } from 'next';
import { DiscoverPage, discoverMetadata, type DiscoverProps } from '@/lib/discover';

// `/artists/<category>[/<city>]` landing pages. The bare `/artists` URL is redirected to `/` (next.config.mjs).
export async function generateMetadata(props: DiscoverProps): Promise<Metadata> {
  return discoverMetadata(props);
}

export default async function ArtistsPage(props: DiscoverProps) {
  return DiscoverPage(props);
}
