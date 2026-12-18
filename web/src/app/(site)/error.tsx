'use client';

// Shown if the artists API cannot be reached (or a page fails to render) instead of a blank crash.
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container">
      <div className="empty" role="alert">
        <h2>We couldn&apos;t load the artists</h2>
        <p>Something went wrong on our side. Please try again in a moment, or message us on WhatsApp and we&apos;ll help you directly.</p>
        <div className="hero__cta" style={{ marginTop: 0, justifyContent: 'center' }}>
          <button className="btn btn--primary" onClick={() => reset()}>Try again</button>
          <a className="btn btn--wa" href="/go/wa" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
        </div>
      </div>
    </div>
  );
}
