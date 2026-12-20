// Where the main myartist.in website lives, and the section anchors the portal navigation points at.
// Local demo default is the static site on port 5500; set NEXT_PUBLIC_MAIN_SITE_URL to change it.
// The anchors are the real section ids in the main site's index.html (#about, #organizers, #artists, #contact).
export const MAIN_SITE_URL = (process.env.NEXT_PUBLIC_MAIN_SITE_URL || 'http://localhost:5500').replace(/\/$/, '');

// The logo, on every portal page including the legal pages.
export const MAIN_HOME_HREF = `${MAIN_SITE_URL}/`;

export const MAIN_NAV = [
  { label: 'About', href: `${MAIN_SITE_URL}/#about` },
  { label: 'Need Artists', href: `${MAIN_SITE_URL}/#organizers` },
  { label: 'For Artists', href: `${MAIN_SITE_URL}/#artists` },
  { label: 'Contact', href: `${MAIN_SITE_URL}/#contact` },
] as const;

// The waitlist form lives in the #contact section of the main site.
export const MAIN_WAITLIST_HREF = `${MAIN_SITE_URL}/#contact`;
