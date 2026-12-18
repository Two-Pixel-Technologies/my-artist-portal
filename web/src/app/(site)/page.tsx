import type { Metadata } from 'next';
import { DiscoverPage, discoverMetadata, type DiscoverProps } from '@/lib/discover';

// The portal lands directly on artist discovery. `/` is the canonical URL of the unfiltered list.
export async function generateMetadata(props: DiscoverProps): Promise<Metadata> {
  return discoverMetadata(props);
}

export default async function Home(props: DiscoverProps) {
  return DiscoverPage(props);
}
