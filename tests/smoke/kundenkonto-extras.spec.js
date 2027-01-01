import {readFileSync} from 'node:fs';
import {test, expect} from './fixtures.js';

const ID = '99999999-8888-4777-8666-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', email_confirmed_at: '2026-01-01T00:00:00Z', identities: [],
  user_metadata: {first_name: 'Test', sponti_onboarding_complete: true}, app_metadata: {}, factors: []};
const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800, aal: 'aal1', amr: []}), 'x'].map(part => Buffer.from(part).toString('base64url')).join('.');
const session = JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user});
const COURSE = 'aaaaaaaa-1111-4222-8333-444444444444';
const NEXT = 'bbbbbbbb-1111-4222-8333-444444444444';
const OFFER = 'cccccccc-1111-4222-8333-444444444444';
const inDays = days => new Date(Date.now() + days * 864e5).toISOString();
const base = {venue: 'Atelier Blume, Bahnhofstrasse 1, 6300 Zug', price: 45, quantity: 2, total: 90, status: 'confirmed', payment_status: 'paid', booked_at: '2026-12-05T10:00:00Z',
  provider_name: 'Studio Blume', provider_id: 'dddddddd-1111-4222-8333-444444444444', guest_name: 'Test Müller', can_review: false, reviewed: false, moved: false, course_id: COURSE, meeting_point: 'Eingang im Hof'};
const shot = async (page, name, info) => { if (process.env.SHOT) { await page.waitForTimeout(400); await page.screenshot({path: `${process.env.SHOT}-${name}-${info.project.name}.png`, fullPage: true}); } };

async function open(page, backend) {
  await page.addInitScript(s => { localStorage.setItem('sponti-customer-auth', s); localStorage.setItem('sponti_cookie_notice_v2', 'x'); }, session);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', /^\/functions\/v1\/.*/, {});
  backend.handle('GET', '/auth/v1/user', user);
  let waiting = [{id: 'w1', course_id: COURSE, course_title: 'Ausgebuchter Kurs', starts_at: inDays(6), venue: 'Zug', quantity: 1, status: 'waiting', place: 2},
    {id: 'w2', course_id: NEXT, course_title: 'Kurs mit Angebot', starts_at: inDays(8), venue: 'Baar', quantity: 1, status: 'offered', offer_token: OFFER, offer_expires_at: inDays(.5)}];
  backend.handle('POST', '/rest/v1/rpc/customer_waitlist', () => ({json: waiting}));
  backend.handle('POST', '/rest/v1/rpc/customer_leave_waitlist', call => { waiting = waiting.filter(w => w.id !== call.body.p_id); return {json: {ok: true}}; });
  let alerts = false;
  backend.handle('POST', '/rest/v1/rpc/sponti_favorite_alerts', call => { if (typeof call.body?.p_enabled === 'boolean') alerts = call.body.p_enabled; return {json: alerts}; });
  backend.handle('POST', '/rest/v1/rpc/customer_bookings', [
    {...base, id: '5f0c1f8e-0001-4222-8333-444444444444', course_title: 'Töpfern für «Einsteiger»', starts_at: inDays(5), ends_at: inDays(5.1), course_open: true},
    {...base, id: '5f0c1f8e-0002-4222-8333-444444444444', course_title: 'Vergangener Kurs', starts_at: inDays(-9), next_course_id: NEXT, next_starts_at: inDays(12)},
    {...base, id: '5f0c1f8e-0003-4222-8333-444444444444', course_title: 'Gratis Kurs', starts_at: inDays(-20), price: 0, total: 0, payment_status: 'not_required'},
  ]);
  await page.goto('/profil.html');
  await expect(page.locator('.customer-board-nav')).toBeVisible();
}

test('Kundenkonto: vier Bereiche, jeder Reiter öffnet genau seine Seite', async ({page, backend}, info) => {
  await open(page, backend);
  const nav = page.locator('.customer-board-nav');
  await expect(nav.locator('button')).toHaveText(['Übersicht', 'Meine Kurse', 'Profil', 'Hilfe']);
  await expect(page.locator('.board-area-tabs:visible')).toHaveCount(0);
  await shot(page, 'uebersicht', info);
  for (const [group, tabs] of [['courses', ['bookings', 'favorites']], ['profile', ['profile', 'preferences', 'security']]]) {
    await page.locator(`[data-cboard-group="${group}"]`).click();
    for (const tab of tabs) {
      if (tab !== tabs[0]) await page.locator(`[data-cboard-tab="${tab}"]`).click();
      await expect(page.locator('.board-area-tabs:visible')).toHaveCount(1);
      await expect(nav.locator('[aria-pressed="true"]')).toHaveAttribute('data-cboard-group', group);
      await expect(page.locator('[data-cboard-view]:not(.cboard-inactive)')).toHaveCount(1);
      await expect(page.locator(`[data-cboard-view="${tab}"]`)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await shot(page, tab, info);
    }
  }
  await nav.locator('[data-cboard-tab="help"]').click();
  await expect(page.locator('.board-area-tabs:visible')).toHaveCount(0);
  await expect(page.locator('[data-cboard-view="help"]')).toBeVisible();
  // Kacheln auf der Übersicht führen in den richtigen Bereich.
  await nav.locator('[data-cboard-tab="overview"]').click();
  await page.locator('.sponti-overview-shortcuts [data-overview-go="favorites"]').click();
  await expect(page.locator('[data-cboard-group="courses"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Kundenkonto: Knöpfe pro Buchung und Beleg als PDF', async ({page, backend}, info) => {
  await open(page, backend);
  await page.locator('[data-cboard-group="courses"]').click();
  const item = text => page.locator('[data-bookings-list] li').filter({hasText: text});
  const coming = item('Töpfern'), past = item('Vergangener Kurs'), free = item('Gratis Kurs');
  // Vergangene und stornierte Buchungen sind zugeklappt, bis man sie öffnet.
  await expect(coming).toBeVisible();
  await expect(past).toBeHidden();
  const archive = page.locator('.booking-archive > summary');
  await expect(archive).toHaveText(/Vergangene und stornierte Buchungen\s*2/);
  await shot(page, 'archiv-zu', info);
  await archive.click();
  await expect(past).toBeVisible();
  await expect(coming.getByRole('link', {name: 'Kurs ansehen'})).toHaveAttribute('href', '/kurs.html?id=' + COURSE);
  await expect(coming.getByRole('link', {name: 'Route'})).toHaveAttribute('href', /google\.com\/maps\/dir\/.*Bahnhofstrasse/);
  await coming.getByText('In Kalender eintragen').click();
  await expect(coming.getByRole('link', {name: 'Google Kalender'})).toHaveAttribute('href', /calendar\.google\.com.*5f0c1f8e-0001/);
  await shot(page, 'kalender', info);
  const [ics] = await Promise.all([page.waitForEvent('download'), coming.getByRole('button', {name: /Apple/}).click()]);
  expect(readFileSync(await ics.path(), 'utf8')).toContain('BEGIN:VEVENT');
  const [ticket] = await Promise.all([page.waitForEvent('download'), coming.getByRole('button', {name: 'Ticket'}).click()]);
  expect(readFileSync(await ticket.path(), 'latin1').startsWith('%PDF')).toBe(true);
  await expect(past.getByRole('button', {name: 'Ticket'})).toHaveCount(0);
  await expect(past.getByRole('link', {name: 'Nochmals buchen'})).toHaveAttribute('href', '/kurs.html?id=' + NEXT);
  await expect(past.getByRole('link', {name: 'Route'})).toHaveCount(0);
  await expect(free.getByRole('link', {name: 'Weitere Kurse von Studio Blume'})).toBeVisible();
  await expect(free.getByRole('button', {name: 'Beleg (PDF)'})).toHaveCount(0);
  const [pdf] = await Promise.all([page.waitForEvent('download'), coming.getByRole('button', {name: 'Beleg (PDF)'}).click()]);
  expect(pdf.suggestedFilename()).toMatch(/^Sponti-Beleg-\d{4}-\d\d-\d\d-5f0c1f8e\.pdf$/);
  const text = readFileSync(await pdf.path(), 'latin1');
  expect(text.startsWith('%PDF-1.4')).toBe(true);
  expect(text).toContain('CHF 90.00');
  if (process.env.SHOT) await pdf.saveAs(`${process.env.SHOT}-beleg.pdf`);
});

test('Kundenkonto: Platzanfragen abmelden und E-Mails zu Favoriten einschalten', async ({page, backend}) => {
  await open(page, backend);
  await page.locator('[data-cboard-group="courses"]').click();
  const box = page.locator('[data-waitlist]');
  await expect(box.locator('li')).toHaveCount(2);
  await expect(box).toContainText('Du bist auf Platz 2 der Warteliste.');
  await expect(box.getByRole('link', {name: 'Jetzt buchen'})).toHaveAttribute('href', `/kurs.html?id=${NEXT}&platz=${OFFER}`);
  const first = box.locator('li').first();
  await first.getByRole('button', {name: 'Abmelden'}).click();
  await first.getByRole('button', {name: 'Nein, behalten'}).click();
  await first.getByRole('button', {name: 'Abmelden'}).click();
  await first.getByRole('button', {name: 'Ja, löschen'}).click();
  await expect(box.locator('li')).toHaveCount(1);
  await expect(box).not.toContainText('Ausgebuchter Kurs');

  await page.locator('[data-cboard-tab="favorites"]').click();
  const toggle = page.getByRole('checkbox', {name: /E-Mails zu meinen Favoriten/});
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(page.locator('.sponti-gespeichert')).toContainText('Du bekommst E-Mails zu deinen Favoriten');
  expect(backend.callsTo('/rest/v1/rpc/sponti_favorite_alerts').at(-1).body).toEqual({p_enabled: true});
});

test('Abmeldelink aus einer Favoriten-Mail wirkt ohne Anmeldung', async ({page, backend}) => {
  backend.handle('POST', '/rest/v1/rpc/sponti_favorite_alerts_off', true);
  await page.goto('/profil.html?favoriten_abmelden=' + OFFER);
  await expect(page.locator('.account-notice').first()).toContainText('Erledigt');
  expect(backend.callsTo('/rest/v1/rpc/sponti_favorite_alerts_off')[0].body).toEqual({p_token: OFFER});
});

test('Kursseite eines ausgebuchten Kurses ist erreichbar und bietet die Platzanfrage an', async ({page, backend}) => {
  await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/sponti_course_page', {id: COURSE, title: 'Ausgebuchter Kurs', description: 'Text', category: 'kunst-handwerk', region: 'zug', venue: 'Zug', starts_at: inDays(5), price: 30, seats: 0});
  await page.goto('/kurs.html?id=' + COURSE);
  await expect(page.getByRole('heading', {name: 'Ausgebuchter Kurs'}).first()).toBeVisible();
  await page.locator('#detail-cta').click();
  await expect(page.getByRole('button', {name: 'Platz unverbindlich anfragen'})).toBeVisible();
  await expect(page.getByText('Dieser Kurs ist ausgebucht.').first()).toBeVisible();
});

test('Reservierter Platz aus der Warteliste: Buchungsseite öffnet sich auch beim letzten Platz', async ({page, backend}) => {
  await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/sponti_course_page', {id: COURSE, title: 'Ausgebuchter Kurs', category: 'kunst-handwerk', region: 'zug', venue: 'Zug', starts_at: inDays(5), price: 30, seats: 0});
  backend.handle('POST', '/rest/v1/rpc/sponti_waitlist_offer', {valid: true, course_id: COURSE, quantity: 1, name: 'Test Person', email: 'smoke@example.com', expires_at: inDays(.5)});
  await page.goto(`/buchung.html?id=${COURSE}&platz=${OFFER}`);
  await expect(page.locator('#booking-layout')).toBeVisible();
  await expect(page.getByText(/1 Platz ist bis .* für dich reserviert/)).toBeVisible();
});
