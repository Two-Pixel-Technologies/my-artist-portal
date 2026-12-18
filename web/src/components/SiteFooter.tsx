import Link from 'next/link';
import Logo from './Logo';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <Link href="/" className="site-footer__brand" aria-label="myartist.in home"><Logo size={22} /></Link>
        <nav className="site-footer__links" aria-label="Policies">
          <Link href="/legal/privacy-policy">Privacy Policy</Link>
          <Link href="/legal/terms-and-conditions">Terms &amp; Conditions</Link>
          <Link href="/legal/cancellation-refund">Cancellation &amp; Refund Policy</Link>
          <a href="/go/wa" target="_blank" rel="noopener noreferrer">Contact</a>
        </nav>
        <div className="site-footer__copy">
          <span className="site-footer__copy-main">© {new Date().getFullYear()} myartist.in. All rights reserved.</span>
          <span className="site-footer__copy-sub">A Venture of Empvoice Services LLP</span>
        </div>
      </div>
    </footer>
  );
}
