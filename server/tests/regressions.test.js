// Regression tests for the backend audit fixes: event-date validation, booking validation, enquiry follow-ups,
// WhatsApp click tracking and log redaction. Every test uses its own temporary database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { api, artistPayload, login, makeApp } from './helpers.js';
import { addYears, bookingDateProblem, enquiryDateProblem, isRealDate, todayIST } from '../src/dates.js';
import { redactUrl } from '../src/logging.js';

const enquiry = (over = {}) => ({ name: 'Riya Shah', phone: '9811111111', consent: true, ...over });
const post = (app, payload) => app.inject({ method: 'POST', url: '/api/public/enquiries', payload });
const count = (app, sql, ...p) => app.db.prepare(sql).get(...p).n;
const daysFromToday = (n) => new Date(Date.parse(`${todayIST()}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/* ------------------------------ date helpers ------------------------------ */
test('date helpers: real dates, IST today, enquiry and booking rules', () => {
  for (const ok of ['2031-02-28', '2032-02-29', '2031-12-31']) assert.equal(isRealDate(ok), true, ok);
  for (const bad of ['2031-02-30', '2031-02-29', '2031-13-01', '2031-00-10', '2031-04-31', '2031-5-1', 'x', '', null, undefined]) assert.equal(isRealDate(bad), false, String(bad));
  // IST rolls over 5.5h before UTC does
  assert.equal(todayIST(Date.parse('2030-06-15T18:29:00Z')), '2030-06-15');
  assert.equal(todayIST(Date.parse('2030-06-15T18:30:00Z')), '2030-06-16');
  const now = Date.parse('2030-06-15T10:00:00Z');
  assert.equal(enquiryDateProblem('2030-06-15', now), null, 'today is allowed');
  assert.match(enquiryDateProblem('2030-06-14', now), /past/);
  assert.match(enquiryDateProblem('2030-02-30', now), /real/);
  assert.equal(enquiryDateProblem('2035-06-15', now), null, 'exactly 5 years ahead is allowed');
  assert.match(enquiryDateProblem('2035-06-16', now), /too far/);
  assert.equal(addYears('2032-02-29', 1), '2033-03-01');
  assert.equal(bookingDateProblem('2026-01-10', now), null, 'past event dates are fine for bookings');
  assert.match(bookingDateProblem('2026-02-30', now), /real/);
  assert.match(bookingDateProblem('1999-12-31', now), /wrong/);
});

/* ----------------------------- enquiry dates ------------------------------ */
test('enquiry event dates: impossible and past dates are rejected, valid future dates accepted', async (t) => {
  const { app, cleanup } = await makeApp();
  t.after(cleanup);
  let n = 0;
  const send = (eventDate) => post(app, enquiry({ phone: `98100000${String(10 + n++)}`, eventDate }));
  for (const bad of ['2031-02-30', '2031-13-01', '2031-00-10', '2020-01-01', daysFromToday(-1), '9999-12-31', addYears(todayIST(), 6), 'not-a-date', '2031-5-1']) {
    const res = await send(bad);
    assert.equal(res.statusCode, 400, `${bad} should be rejected, got ${res.statusCode}`);
  }
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 0, 'rejected enquiries store nothing');
  for (const good of [todayIST(), daysFromToday(1), daysFromToday(200), null, undefined]) {
    const res = await send(good);
    assert.equal(res.statusCode, 200, `${good} should be accepted: ${res.body}`);
  }
  const stored = app.db.prepare('SELECT event_date AS d FROM enquiries ORDER BY id').all().map((r) => r.d);
  assert.equal(stored[0], todayIST());
  assert.equal(stored.at(-1), null);
});

/* -------------------------------- bookings -------------------------------- */
test('bookings: unknown enquiry is a 400, dates are validated, commission cannot exceed the amount', async (t) => {
  const { app, cleanup } = await makeApp();
  t.after(cleanup);
  const call = api(app, await login(app));
  const artist = (await call('POST', '/artists', artistPayload(app))).json().artist;
  const base = { artistId: artist.id, clientName: 'Client One' };

  let res = await call('POST', '/bookings', { ...base, enquiryId: 99999 });
  assert.equal(res.statusCode, 400, res.body);
  assert.match(res.json().error, /enquiry/i);
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM bookings'), 0);

  for (const eventDate of ['2026-02-30', '2026-13-01', '1999-01-01', '2999-01-01', 'soon']) {
    res = await call('POST', '/bookings', { ...base, eventDate });
    assert.equal(res.statusCode, 400, `${eventDate} -> ${res.statusCode}`);
  }
  for (const eventDate of ['2020-03-01', '2026-01-10', daysFromToday(30), null]) {
    res = await call('POST', '/bookings', { ...base, eventDate });
    assert.equal(res.statusCode, 200, `${eventDate} -> ${res.body}`);
  }

  res = await call('POST', '/bookings', { ...base, amount: 1000, commissionAmount: 1001 });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().error, /commission/i);
  assert.equal((await call('POST', '/bookings', { ...base, amount: 1000, commissionAmount: 1000 })).statusCode, 200, 'equal is allowed');
  assert.equal((await call('POST', '/bookings', { ...base, amount: 1000, commissionAmount: 0 })).statusCode, 200);
  assert.equal((await call('POST', '/bookings', { ...base, commissionAmount: 500 })).statusCode, 200, 'commission before an amount is known is allowed');

  // PATCH is judged against the stored values, not just the request
  const id = (await call('POST', '/bookings', { ...base, amount: 10000, commissionAmount: 2000 })).json().id;
  assert.equal((await call('PATCH', `/bookings/${id}`, { amount: 1500 })).statusCode, 400, 'lowering the amount below the stored commission');
  assert.equal((await call('PATCH', `/bookings/${id}`, { commissionAmount: 20000 })).statusCode, 400, 'raising the commission above the stored amount');
  assert.equal((await call('PATCH', `/bookings/${id}`, { amount: 1500, commissionAmount: 1000 })).statusCode, 200, 'both changed together and consistent');
  assert.equal((await call('PATCH', `/bookings/${id}`, { eventDate: '2026-02-30' })).statusCode, 400);
  assert.equal((await call('PATCH', `/bookings/${id}`, { eventDate: '2026-03-02', status: 'completed' })).statusCode, 200);
  const row = app.db.prepare('SELECT amount, commission_amount AS c, event_date AS d FROM bookings WHERE id = ?').get(id);
  assert.deepEqual({ ...row }, { amount: 1500, c: 1000, d: '2026-03-02' });
  assert.equal((await call('PATCH', '/bookings/99999', { status: 'completed' })).statusCode, 404);

  // a booking made from an enquiry follows the same money rule, and a good one still works
  const eid = Number((await post(app, enquiry({ phone: '9822222222' }))).json().ref && app.db.prepare('SELECT id FROM enquiries').get().id);
  assert.equal((await call('POST', `/enquiries/${eid}/booking`, { artistId: artist.id, amount: 100, commissionAmount: 500 })).statusCode, 400);
  assert.equal((await call('POST', `/enquiries/${eid}/booking`, { artistId: artist.id, amount: 5000, commissionAmount: 500 })).statusCode, 200);
});

/* ----------------------------- duplicate enquiries ----------------------------- */
test('duplicate enquiries keep the original and retain every later detail', async (t) => {
  const { app, cleanup } = await makeApp();
  t.after(cleanup);
  const call = api(app, await login(app));
  const artist = (await call('POST', '/artists', artistPayload(app))).json().artist;
  const first = await post(app, enquiry({ artistId: artist.publicId, message: 'Need a singer for sangeet', occasion: 'Wedding', eventCity: 'Surat' }));
  const ref = first.json().ref;
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 1);
  const notifs = () => count(app, `SELECT COUNT(*) AS n FROM notifications WHERE type = 'enquiry'`);
  assert.equal(notifs(), 1);

  // exact repeat (double click): no change, no extra notification
  const repeat = await post(app, enquiry({ artistId: artist.publicId, message: 'Need a singer for sangeet', occasion: 'Wedding', eventCity: 'Surat' }));
  assert.equal(repeat.json().ref, ref);
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 1);
  assert.equal(notifs(), 1, 'an exact repeat raises no notification');
  assert.equal(app.db.prepare('SELECT message FROM enquiries').get().message, 'Need a singer for sangeet');

  // follow-up with new date, new message and an email
  const date = daysFromToday(90);
  const follow = await post(app, enquiry({ artistId: artist.publicId, message: 'Actually the function is on a Sunday evening', eventDate: date, email: 'riya@example.com' }));
  assert.equal(follow.statusCode, 200);
  assert.equal(follow.json().ref, ref, 'same reference returned');
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 1, 'still a single enquiry');
  const row = app.db.prepare('SELECT * FROM enquiries').get();
  assert.ok(row.message.startsWith('Need a singer for sangeet'), 'original message preserved at the start');
  assert.match(row.message, /Follow-up received/);
  assert.match(row.message, /Actually the function is on a Sunday evening/);
  assert.equal(row.event_date, date, 'blank event date filled in from the follow-up');
  assert.equal(row.email, 'riya@example.com');
  assert.equal(row.event_city, 'Surat');
  assert.equal(row.name, 'Riya Shah');
  assert.equal(notifs(), 2, 'admin is notified about the follow-up');
  assert.match(app.db.prepare(`SELECT title FROM notifications ORDER BY id DESC LIMIT 1`).get().title, /Follow-up/);

  // a different date than the stored one is appended, not overwritten
  const later = daysFromToday(120);
  await post(app, enquiry({ artistId: artist.publicId, eventDate: later, eventCity: 'Vadodara', name: 'Riya S.' }));
  const r2 = app.db.prepare('SELECT * FROM enquiries').get();
  assert.equal(r2.event_date, date, 'original date stays');
  assert.match(r2.message, new RegExp(`Event date: ${later}`));
  assert.match(r2.message, /Event city: Vadodara/);
  assert.match(r2.message, /Name given: Riya S\./);

  // the same message again is not appended twice
  await post(app, enquiry({ artistId: artist.publicId, message: 'Actually the function is on a Sunday evening' }));
  assert.equal((app.db.prepare('SELECT message FROM enquiries').get().message.match(/Sunday evening/g) || []).length, 1);

  // different artist (or none) is a separate enquiry
  const general = await post(app, enquiry({ message: 'general question' }));
  assert.notEqual(general.json().ref, ref);
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 2);

  // another visitor / phone is untouched
  const other = await post(app, enquiry({ phone: '9833333333', artistId: artist.publicId }));
  assert.notEqual(other.json().ref, ref);
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 3);

  // the stored message is capped
  for (let i = 0; i < 12; i++) await post(app, enquiry({ artistId: artist.publicId, message: `${i}-${'x'.repeat(900)}` }));
  assert.ok(app.db.prepare('SELECT message FROM enquiries WHERE phone = ? AND artist_id IS NOT NULL').get('9811111111').message.length <= 5000);
});

test('concurrent identical and differing enquiries produce exactly one row and lose nothing', async (t) => {
  const { app, cleanup } = await makeApp();
  t.after(cleanup);
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => post(app, enquiry({ phone: '9844444444', message: `variant ${i}` }))));
  assert.ok(results.every((r) => r.statusCode === 200));
  assert.equal(new Set(results.map((r) => r.json().ref)).size, 1, 'one shared reference');
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries'), 1);
  const msg = app.db.prepare('SELECT message FROM enquiries').get().message;
  for (let i = 0; i < 12; i++) assert.ok(msg.includes(`variant ${i}`), `variant ${i} retained`);
  const dup = await Promise.all(Array.from({ length: 12 }, () => post(app, enquiry({ phone: '9855555555', message: 'same' }))));
  assert.equal(new Set(dup.map((r) => r.json().ref)).size, 1);
  assert.equal(count(app, 'SELECT COUNT(*) AS n FROM enquiries WHERE phone = ?', '9855555555'), 1);
});

/* -------------------------------- WhatsApp -------------------------------- */
test('WhatsApp: GET counts, HEAD does not, unknown / retired / malformed IDs are not tracked as artist clicks', async (t) => {
  const { app, cleanup } = await makeApp();
  t.after(cleanup);
  const call = api(app, await login(app));
  const artist = (await call('POST', '/artists', artistPayload(app))).json().artist;
  const retired = (await call('POST', '/artists', artistPayload(app, { phone: '9876500001', fullName: 'Old Timer', stageName: null, headline: 'Retired act', status: 'archived' }))).json().artist;
  const clicks = () => count(app, 'SELECT COUNT(*) AS n FROM wa_clicks');
  const forArtist = () => count(app, 'SELECT COUNT(*) AS n FROM wa_clicks WHERE artist_id IS NOT NULL');
  const loc = (res) => decodeURIComponent(res.headers.location);

  let res = await app.inject({ url: `/go/wa?a=${artist.publicId}` });
  assert.equal(res.statusCode, 302);
  assert.match(res.headers.location, /^https:\/\/wa\.me\/\d+\?text=/);
  assert.ok(loc(res).includes(artist.publicId), 'artist ID prefilled');
  assert.equal(clicks(), 1);
  assert.equal(forArtist(), 1);
  assert.equal(app.db.prepare('SELECT artist_id FROM wa_clicks').get().artist_id, artist.id);

  res = await app.inject({ url: `/go/wa?a=${artist.publicId.toLowerCase()}` });
  assert.ok(loc(res).includes(artist.publicId), 'lowercase ID accepted');
  assert.equal(clicks(), 2);

  // HEAD: same redirect, never logged
  res = await app.inject({ method: 'HEAD', url: `/go/wa?a=${artist.publicId}` });
  assert.equal(res.statusCode, 302);
  assert.match(res.headers.location, /^https:\/\/wa\.me\//);
  res = await app.inject({ method: 'HEAD', url: '/go/wa' });
  assert.equal(res.statusCode, 302);
  assert.equal(clicks(), 2, 'HEAD requests are not clicks');

  // generic click (no artist asked for) still counts, as a non-artist click
  res = await app.inject({ url: '/go/wa' });
  assert.equal(res.statusCode, 302);
  assert.ok(!loc(res).includes('MA-'));
  assert.equal(clicks(), 3);
  assert.equal(forArtist(), 2);

  // made-up, malformed, retired and injected IDs: still redirect (generic message), but are not logged at all
  for (const a of ['MA-ZZZZ', 'garbage', 'MA-', "MA-47ZW'--", `${artist.publicId}&text=evil`, retired.publicId]) {
    res = await app.inject({ url: `/go/wa?a=${encodeURIComponent(a)}` });
    assert.equal(res.statusCode, 302, a);
    assert.ok(!loc(res).includes('MA-'), `${a}: generic message only`);
    assert.ok(!res.headers.location.includes('evil'), a);
  }
  res = await app.inject({ url: '/go/wa?a=x&a=y' });
  assert.equal(res.statusCode, 302);
  assert.equal(clicks(), 3, 'invalid or unknown IDs add no rows');
  assert.equal(forArtist(), 2);
  assert.equal(res.headers['cache-control'], 'no-store');
});

/* --------------------------------- logging --------------------------------- */
test('redactUrl hides review tokens and sensitive query values but keeps useful parts', () => {
  assert.equal(redactUrl('/api/public/review/AbC123_-tokenvalue'), '/api/public/review/[redacted]');
  assert.equal(redactUrl('/review/AbC123?x=1'), '/review/[redacted]?x=1');
  assert.equal(redactUrl('/api/public/artists?q=my%20secret&sort=top&city=surat'), '/api/public/artists?q=[redacted]&sort=top&city=surat');
  assert.equal(redactUrl('/api/admin/artists?q=9811111111&status=active'), '/api/admin/artists?q=[redacted]&status=active');
  assert.equal(redactUrl('/x?phone=9811111111&email=a@b.co&name=Riya&password=pw&token=t'), '/x?phone=[redacted]&email=[redacted]&name=[redacted]&password=[redacted]&token=[redacted]');
  assert.equal(redactUrl('/x?%71=hidden'), '/x?%71=[redacted]', 'encoded key names are decoded before matching');
  assert.equal(redactUrl('/x?q[]=a&q[]=b'), '/x?q[]=[redacted]&q[]=[redacted]');
  assert.equal(redactUrl('/api/public/filters'), '/api/public/filters');
  assert.equal(redactUrl('/go/wa?a=MA-47ZW'), '/go/wa?a=MA-47ZW');
  assert.equal(redactUrl('/healthz?'), '/healthz?');
  assert.equal(redactUrl(undefined), '');
});

test('server log never contains review tokens or search text, but still records requests and errors', async (t) => {
  const lines = [];
  const stream = new Writable({ write(chunk, _enc, cb) { lines.push(...chunk.toString().split('\n').filter(Boolean)); cb(); } });
  const { app, cleanup } = await makeApp({ logger: { level: 'info', stream } });
  t.after(cleanup);
  const call = api(app, await login(app));
  const { artist } = { artist: (await call('POST', '/artists', artistPayload(app))).json().artist };
  const bookingId = (await call('POST', '/bookings', { artistId: artist.id, clientName: 'Log Client' })).json().id;
  const url = (await call('POST', `/bookings/${bookingId}/review-link`)).json().url;
  const token = url.split('/').pop();

  await app.inject({ url: `/api/public/review/${token}` });
  await app.inject({ url: '/api/public/artists?q=very-private-search&sort=top' });
  await app.inject({ url: `/api/admin/artists?q=9876543210`, headers: { cookie: 'ma_session=abc' } });
  await app.inject({ url: '/api/public/review/' + token + '/nope' });
  await new Promise((r) => setTimeout(r, 50));

  const all = lines.join('\n');
  assert.ok(all.length > 0, 'requests are still logged');
  assert.ok(!all.includes(token), 'review token is not in the log');
  assert.ok(!all.includes('very-private-search'), 'public search text is not in the log');
  assert.ok(!all.includes('9876543210'), 'admin search for a phone number is not in the log');
  assert.ok(!all.includes('ma_session'), 'cookies are not in the log');
  assert.ok(all.includes('/api/public/review/[redacted]'), 'route is still identifiable');
  assert.ok(all.includes('sort=top'), 'non-sensitive parameters are kept');
  assert.ok(lines.some((l) => /"statusCode":200/.test(l)), 'responses are logged');

  // useful error logging survives: an unexpected failure is still logged with its message and stack
  lines.length = 0;
  const realPrepare = app.db.prepare;
  app.db.prepare = () => { throw new Error('unexpected failure in handler'); };
  const res = await app.inject({ url: '/api/public/filters' });
  app.db.prepare = realPrepare;
  assert.equal(res.statusCode, 500);
  assert.equal(res.json().error, 'Something went wrong', 'client sees nothing internal');
  await new Promise((r) => setTimeout(r, 50));
  const errLine = lines.map((l) => JSON.parse(l)).find((l) => l.level >= 50);
  assert.ok(errLine, 'error level entry written');
  assert.match(JSON.stringify(errLine), /unexpected failure in handler/);
  assert.ok(errLine.err?.stack, 'stack trace retained');
});
