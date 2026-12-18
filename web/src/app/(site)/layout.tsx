import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
// Public-portal-only styles. Every rule inside is scoped under `.portal`, so admin and review pages are unaffected.
import '../portal.css';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
