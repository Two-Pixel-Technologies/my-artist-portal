# CLAUDE.md: myartist.in portal

Context for any Claude session working in this repo. Read this first.

## The business
- **myartist.in** is a curated marketplace/agency for event artists in India (singers, DJs, makeup artists, dancers, hosts, comedians, folk artists, musicians, magicians…) for weddings, corporate events, birthdays, college fests, religious and cultural events. Operated by Empvoice Services LLP. Strongest in Gujarat; has 300+ artists.
- **The admin team is the gatekeeper.** Visitors never get an artist's name, photo or contact details. They browse anonymised cards, then either (a) tap **WhatsApp**, which opens the My Artist WhatsApp number with the artist's ID pre-filled, or (b) tap **Enquire for details** and fill a form. The admin looks the artist up by ID and continues on WhatsApp or by phone, sending more options too.
- **Bookings, payments and negotiation happen offline** (WhatsApp/calls). The portal only records them minimally. **The company takes a commission.** No prices are shown anywhere on the public site.
- **Reviews:** after an event the admin clicks **Get review**, which generates a one-time link to share over WhatsApp. The client submits 5 star ratings plus optional text; the link then never works again.
- The original site was a static one-pager (HTML/CSS/JS on GitHub Pages, Google Forms, EmailJS waitlist). It is still at the repo root, untouched, until cutover.

## Decisions already made (do not re-litigate)
- Stack: **SQLite + Node.js (Fastify) API** and a **Next.js (React) site** for SEO. Mobile-first.
- Photos are **blurred**, not hidden. The name is never sent to the browser at all.
- Only a **single search page** (`/artists`), no individual artist pages. Enquiry is a popup/sheet.
- **No prices** shown. Experience, events done and reviews are the headline facts on each card.
- **Admins:** log in with email + password. Any admin can add/deactivate/reset other admins (starts with ~5). No roles.
- **Alerts:** in-portal notification bell and inbox only (no Telegram/WhatsApp alerts yet; planned later).
- **No logins for artists or visitors.** No artist self-service, availability calendar or in-app payments for now.
- No default city on the artists page (visitors come from different cities).
- Design: **dark, matching the existing site's tokens** (bg `#08080f`, surface `#13141f`, Fraunces + Inter, orange gradient pill buttons, WhatsApp as green-outlined pill). It was deliberately toned down (smaller type, muted use of orange) after the first pass felt "in your face". Keep it calm, minimal, with the important numbers (rating, experience, events) most prominent and filters shown as short one-line rows instead of walls of chips.

## Repo layout
```
server/                Fastify + better-sqlite3 API (ESM, plain JS, no build step)
  src/config.js        env + constants (occasions, group types, review categories)
  src/schema.js        ordered SQL migrations (append only, never edit applied ones)
  src/db.js            open/migrate, settings, audit(), notify()
  src/security.js      scrypt passwords, token hashing, public-ID generator, phone normalisation
  src/services/        artists (zod input + leak check + save), public (the PUBLIC whitelist + search),
                       excel (template/import/export), images (sharp blur), catalog (seed categories/cities)
  src/routes/public.js public API, enquiries, /go/wa, /media/p/*, one-time review endpoints, sitemap data
  src/routes/admin/    index (auth/CSRF), artists, deals (enquiries, bookings, review links, reviews), misc
  scripts/seed.js      demo data + demo admin;  scripts/create-admin.js
  tests/               19 node:test tests (npm test)
web/                   Next.js 15 / React 19 / TypeScript (strict:false)
  src/app/(site)/      home, artists/[[...seo]] (category/city landing pages), legal/[slug]
  src/app/review/[token]  public one-time review page
  src/app/admin/       login + (panel)/ pages: dashboard, enquiries, artists (+new, [id], import),
                       bookings, reviews, admins, settings
  src/components/      Explorer, FilterSheet, ArtistCard, EnquireSheet, Sheet, admin/*
  src/lib/             api.ts (server fetch), client.ts (browser fetch), filters.ts (URL <-> filters), icons.tsx
  src/app/globals.css  the whole design system (tokens + components + admin)
```
The browser only talks to the Next origin; `next.config.mjs` rewrites `/api`, `/media`, `/go` to the API (`API_URL`, default `http://127.0.0.1:4000`), so cookies stay same-origin.

## Run locally
```bash
npm run install:all     # installs server/ and web/
npm run seed            # demo artists, photos, enquiries, admin (skips if artists exist; `-- --force` adds again)
npm run dev:api         # http://127.0.0.1:4000
npm run dev:web         # http://localhost:3000   (admin: /admin)
npm test                # API tests
npm run build           # production build of web
```
Demo admin: `admin@myartist.in` / `ChangeMe-12345` (local only). To reset demo data: delete `server/data` and re-seed. Real admin: `ADMIN_PASSWORD='…' npm --prefix server run create-admin -- email "Name"`. Needs Node 20+ (developed on 22). Env vars are listed in `server/.env.example`.

## Invariants that must not break
1. **Public API whitelist** (`toPublicArtist` in `server/src/services/public.js`): fields are listed explicitly, never spread. A test pins the exact key list. Never expose name, stage name, phone, email, socials, prices, exact counts, internal notes. Experience and events are bucketed (`8+ yrs`, `150+`).
2. **Public search only matches public fields** (headline, summary, city, category, tags, languages, occasions), never names or phones.
3. **Leak check on public text** (`findLeaks` in `services/artists.js`): headline/summary/tags are rejected if they contain the artist's name words (generic words like "folk", "troupe" are exempt), phone numbers, emails/@handles, or links. Applies to admin saves and Excel import.
4. **Photos:** original in `data/private/` (admin-only endpoint); blurred derivative (18px → 240px + blur) in `data/public/` under a random key. Never derive file names from ids or names.
5. **Review links:** only the SHA-256 of the token is stored; GET never consumes it (WhatsApp link previews); submission is an atomic `UPDATE … WHERE used_at IS NULL`; new link revokes old; reviews are held for approval; public rating shows from 3 approved reviews (`minReviewsToShow`).
6. **Admin API:** session cookie (httpOnly, SameSite=Lax) plus a required `x-requested-with: ma-admin` header on writes; login lockout after 5 failures per email / 30 per IP per 15 min; deactivated admins are signed out at once; cannot deactivate yourself or the last admin.
7. **Enquiries:** honeypot field, rate limit (6/h/IP), 10-minute double-submit dedupe, optional Cloudflare Turnstile (`TURNSTILE_SECRET`).
8. Phone numbers are normalised to 10-digit Indian mobiles and are unique per artist.

## Gotchas learned
- Node's test runner needs a glob: `node --test "tests/*.test.js"` (already in package.json; don't change to a bare `tests/`).
- Pin **TypeScript 5** in `web/` (Next 15 rejects TypeScript 7).
- Fonts are self-hosted via `@fontsource*` (no runtime Google calls).
- CSS class names are global: a `.star` clash once broke the rating stat; the review-page star is `.rstar`.
- Don't use `rm -rf`/process-killing in helper scripts on the user's laptop: its Claude sandbox blocks them and the sandbox also blocks `registry.npmjs.org`. The user runs installs in their own terminal (nvm for Node).
- SQLite timestamps are UTC strings (`YYYY-MM-DD HH:MM:SS`); the admin UI parses them with `parseTs` in `components/admin/ui.tsx`.
- Next's rewrite must pass the `/go/wa` 302 through to `wa.me` (verified working).

## Status
Built and verified: all public pages, filters, enquiry flow, WhatsApp hand-off, the admin portal (dashboard, enquiries with notes/assignment/booking, artists CRUD with extensive fields + photo, Excel template/preview/commit/export, bookings, Get-review links, review moderation, admins, settings, audit log), 19 passing API tests, production `next build`. Last verified end to end in a real browser (Playwright).

## Not done / next ideas
- **Legal pages** are the original text migrated as-is. They still say the site only introduces parties and takes no payments. Update for the commission/introduction model and DPDP Act 2023 before launch.
- **Deployment:** needs a server with a persistent disk (SQLite file + photos in `DATA_DIR`); run API and web behind a reverse proxy (e.g. Caddy), set `NEXT_PUBLIC_SITE_URL`, `SITE_URL`, `TRUST_PROXY=1`, `IP_SALT`, HTTPS; back up `DATA_DIR` (Litestream or nightly copy). Don't point the live domain at it, or merge to `main` (GitHub Pages serves the old site from the root), until deployed. Docker/Caddy config not written yet.
- Hindi/Gujarati UI, WhatsApp/Telegram alerts, artist availability, artist self-service, payments, photos via Excel (currently uploaded per artist after import).
- Possible later: apply the same calm styling polish across admin; add a "Use my location" option in the city picker.

## Conventions
- Match the existing code style; server is plain ESM JS with zod validation; keep public text anonymous; prefer small, targeted changes.
- Commit messages end with the attribution lines the session provides. Develop on the branch you are given; do not open PRs unless asked.
- Design reference (private canvas of mockups, desktop and mobile): https://claude.ai/artifact/Mgbqu5vRs3gwPMxoeHHUob
