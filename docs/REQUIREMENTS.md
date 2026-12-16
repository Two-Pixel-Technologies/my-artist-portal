# Requirements addressed

A summary of everything requested for the myartist.in portal and where it lives in the code. Status: **Done** means built and exercised in a real browser and/or covered by tests; **Partial** and **Deferred** say what is missing.

## 1. Platform

| Requirement | Status | Where |
|---|---|---|
| Move from a view-only static site (Google Forms, one page) to a portal | Done | `server/` + `web/`; the old site is left untouched at the repo root until cutover |
| SQLite database | Done | `server/src/schema.js`, `server/src/db.js` |
| Node.js backend | Done | Fastify API in `server/` |
| Frontend in a language good for SEO | Done | Next.js (React), server-rendered public pages, `web/` |
| Mobile-first website | Done | Phone layout is the base; wider screens add the desktop rail (`web/src/app/globals.css`) |
| Understand the business first, then plan with improvements and gaps | Done | Plan delivered in conversation; decisions recorded in `CLAUDE.md` |

## 2. Visitor experience (public site)

| Requirement | Status | Where |
|---|---|---|
| Separate artists page where visitors search and filter | Done | `web/src/app/(site)/artists/[[...seo]]/page.tsx`, `components/Explorer.tsx` |
| Filter by location (state, city) | Done | State chips and city list in `FilterSheet.tsx`; an artist also matches the cities they travel to |
| Filter by type of artist | Done | Singer, DJ, makeup artist, dancer, host, comedian, folk artist, musician, magician, sketch artist; more can be added in admin |
| Other useful filters | Done | Occasion, language, experience, rating, free-text search, sort |
| No default city (visitors come from different places) | Done | City starts as "Anywhere" |
| Filters minimal and easy to read on mobile | Done | One-line filter rows, one picker per filter, live result count on the button |
| List of available artists as cards | Done | `ArtistCard.tsx` |
| Photo present but blurred | Done | Blurred on the server at upload (`server/src/services/images.js`); the original is admin-only |
| Name must not reach the browser at all | Done | Public API returns an explicit field list only (`server/src/services/public.js`); a test pins the exact keys |
| Show experience, reviews, events done and other useful details | Done | Rating and review count, experience, events done (shown as ranges), languages, category, city, verified badge |
| No contact details, phone, Instagram or anything that allows direct contact | Done | Never selected into public responses; public search cannot match names or phones; headline/summary/tags are scanned and rejected if they contain a name, phone, email, handle or link |
| No prices shown | Done | Prices exist only in the admin API |
| Card label "contact us / enquire" instead of "name shared on enquiry" | Done | Main button reads "Enquire for details" |
| Button 1: WhatsApp with the artist ID pre-filled to the My Artist number | Done | `/go/wa?a=MA-XXXX` logs the click, then opens `wa.me` with the ID in the message |
| Button 2: on-site enquiry form; admin is notified | Done | `EnquireSheet.tsx` posts to `/api/public/enquiries`; creates an in-portal notification |
| Artist ID that admin can look up | Done | Random public ID such as `MA-7K3Q`, searchable in admin |
| Single search page only; enquiry as a popup | Done | No individual artist pages |

## 3. Admin portal

| Requirement | Status | Where |
|---|---|---|
| Admin portal to see all artists | Done | `/admin/artists` with search and filters |
| Register artists with extensive fields | Done | Identity and contact, public profile, categories, languages, occasions, tags, location and travel cities, experience, commercials, logistics, portfolio links, status, internal notes, photo (`ArtistForm.tsx`) |
| Add artists via Excel | Done | Template download, upload, preview with row-level errors and duplicates, commit; plus export (`server/src/services/excel.js`) |
| Admin login by email and password (any email) | Done | Scrypt-hashed passwords, session cookie, lockout after repeated failures |
| 5 admins to start, admins can create more | Done | `/admin/admins`: any admin can add, deactivate and reset others; cannot deactivate yourself or the last admin |
| Notifications as an item in the portal (no WhatsApp/Telegram yet) | Done | Notification bell and dashboard activity feed; new enquiries and reviews raise them |
| Enquiry handling | Done | Inbox with status pipeline, notes, assignment, click-to-call and WhatsApp links |
| Bookings and other operations handled offline | Done | Only a minimal booking record (client, artist, date, amount, commission, status) |
| Company takes a commission | Done | Commission percentage per artist; deal amount and commission per booking |
| 300+ artists | Done | Excel import and paging built for this scale |

## 4. Reviews

| Requirement | Status | Where |
|---|---|---|
| Admin "get review" button generates a link to share over WhatsApp | Done | On each booking; copy link or send on WhatsApp |
| One-time link: once filled it never opens again | Done | Token stored only as a hash; link-preview bots cannot use it up; atomic submit so simultaneous submits create one review; expiry (default 30 days); a new link cancels the old one |
| 5-star ratings in 4 to 5 categories plus a review box, like Google | Done | Punctuality, performance quality, professionalism, communication, value for money, plus optional text (`web/src/app/review/[token]`) |
| Moderation and trust (added from the plan) | Done | Reviews wait for approval; a public rating shows from 3 approved reviews; review text is not editable |

## 5. Design

| Requirement | Status | Where |
|---|---|---|
| Show design options before coding | Done | Three desktop directions, then mobile screens, on a private design canvas (linked in `CLAUDE.md`) |
| Design that is not generic AI slop | Done | Settled on a dark direction matching the existing site |
| Mobile versions first | Done | List, filters sheet, city picker, enquiry sheet, confirmation |
| Card layout: image smaller, information first | Done | Small blurred thumbnail with ID; rating, experience and events done in a stat strip |
| Filters cleaner and less text-heavy | Done | Rows plus single-purpose pickers |
| Tone down fonts and colours | Done | Smaller type, muted use of orange |
| Match the existing page's colours and fonts | Done | Tokens taken from the live site's `style.css` (colours, Fraunces and Inter, pill buttons, brand mark and wordmark) |
| Apply the same design to desktop | Done | Filter rail plus the same card |

## 6. Improvements added beyond the original brief

- Explicit public data whitelist, leak scanning on public text, server-generated blur with random file names
- Honeypot, rate limits and a double-submit guard on the enquiry form; optional Cloudflare Turnstile
- Admin security: CSRF header on writes, login lockout, instant sign-out of deactivated admins, audit log
- SEO landing pages for category and city combinations, with sitemap, `robots.txt` and metadata; duplicate filter views are marked `noindex`
- Dashboard with enquiry pipeline, awaiting-review count and top artists by enquiries and WhatsApp clicks
- Bookings feed the review flow, so reviews are tied to real bookings
- 19 automated tests covering privacy, one-time links, concurrency, import, rate limits and admin rules

## 7. Operations and delivery

| Item | Status |
|---|---|
| Run locally (install, seed demo data, start API and web) | Done; README and `CLAUDE.md` have the commands |
| Project context file for future sessions | Done (`CLAUDE.md`) |
| Code pushed to the `claude/adoring-ramanujan-j0wrv8` branch | Done; no pull request opened |
| Stopped tracking the committed `node_modules` | Done |

## 8. Not done yet

- **Legal pages:** migrated as written. They still say the site only introduces parties and takes no payments; update for the commission model and the DPDP Act 2023 before launch.
- **Deployment:** needs a server with a persistent disk, a reverse proxy, HTTPS and backups. No Docker or Caddy config yet. Do not point the live domain at it, or merge to `main`, until it is deployed.
- **Alerts:** WhatsApp and Telegram notifications (planned for later).
- **Hindi and Gujarati** interface.
- **Out of scope for now (by decision):** artist and visitor logins, artist availability calendars, in-app payments.
- **Photos in Excel imports:** photos are uploaded per artist after importing.
