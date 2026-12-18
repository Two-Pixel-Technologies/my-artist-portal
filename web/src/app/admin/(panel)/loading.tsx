import { SkeletonBlock } from '@/components/admin/ui';

// Shown inside the admin frame while the next admin page is being fetched. The sidebar stays put and the clicked item shows its own pending dot;
// the active highlight only moves once the new page has actually rendered.
export default function Loading() {
  return <section className="panel" aria-busy="true"><SkeletonBlock lines={5} /></section>;
}
