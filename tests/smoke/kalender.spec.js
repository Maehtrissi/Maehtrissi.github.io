import {build} from 'esbuild';
import {test, expect, makeCourse} from './fixtures.js';

// Kalender der Kursanbieter: öffentliche Seite und «Meine Kurse». Uhr steht auf Freitag, 15. Januar 2027.
const ID = '99999999-2222-4333-8444-555555555555';
const id = (n) => '11111111-2222-4333-8444-00000000000' + n;
const shot = async (page, name) => { if (process.env.SHOT_KALENDER) { await page.waitForTimeout(400); await page.screenshot({path: `${process.env.SHOT_KALENDER}/${name}-${test.info().project.name}.png`, fullPage: true}); } };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test.beforeEach(async ({page}) => { await page.clock.setFixedTime(new Date('2027-01-15T09:00:00Z')); });

test('Anbieterseite: Reiter «Kalender» zeigt die Termine pro Monat', async ({page, backend}) => {
  const dates = ['2027-01-20T17:00:00Z', '2027-01-20T19:00:00Z', '2027-01-31T23:30:00Z', '2027-03-02T17:00:00Z'];
  backend.handle('POST', '/rest/v1/rpc/public_provider_page', {provider_id: ID, company: 'Studio Beispiel', courses: dates.map((starts_at, n) =>
    makeCourse({id: id(n), title: ['Yoga am Abend', 'Pilates', 'Nachtkurs', 'Frühlingsyoga'][n], starts_at, ends_at: n ? null : '2027-01-20T18:15:00Z'}))});
  await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
  await page.goto('/anbieterprofil.html?id=' + ID);
  await expect(page.locator('.spc')).toBeHidden();
  await page.getByRole('tab', {name: 'Kalender'}).click();
  await expect(page).toHaveURL(/#kalender$/);
  await expect(page.locator('.spc-title')).toHaveText('Januar 2027');
  const cards = page.locator('.spc-agenda .pp-course');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAttribute('href', '/kurs.html?id=' + id(0));
  await expect(cards.first()).toContainText('18:00 – 19:15');
  await expect(page.getByRole('button', {name: 'Mittwoch, 20. Januar, 2 Termine'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', {name: 'Vorheriger Monat'})).toBeDisabled();
  await shot(page, 'anbieterseite');
  expect(await fits(page)).toBe(true);
  // 23:30 UTC am 31. Januar ist in der Schweiz schon der 1. Februar.
  const next = page.getByRole('button', {name: 'Nächster Monat'});
  await next.click();
  await expect(next).toBeFocused();
  await expect(page.locator('.spc-agenda-title')).toHaveText('Montag, 1. Februar');
  await expect(cards).toContainText(['Nachtkurs']);
  await next.click();
  await next.click();
  await expect(page.locator('.spc-title')).toHaveText('April 2027');
  await expect(page.locator('.spc-agenda')).toContainText('In diesem Monat gibt es keine Termine.');
  await page.getByRole('button', {name: 'Zum nächsten Termin am 20. Januar'}).click();
  await expect(cards).toHaveCount(2);
});

test('Anbieterseite: Kalender ist auch ohne Termine da', async ({page, backend}) => {
  backend.handle('POST', '/rest/v1/rpc/public_provider_page', {provider_id: ID, company: 'Studio Beispiel', courses: []});
  await page.goto('/anbieterprofil.html?id=' + ID + '#kalender');
  await expect(page.locator('.spc-title')).toHaveText('Januar 2027');
  await expect(page.locator('.spc-agenda')).toHaveText('In diesem Monat gibt es keine Termine.');
});

test('Anbieterkonto: Kalender zeigt alle Termine und öffnet sie zum Bearbeiten', async ({page, backend}) => {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const row = (n, title, starts_at, extra = {}) => ({id: id(n), provider_id: ID, title, category: 'Tanz', region: 'zug', venue: 'Studio Blume, Zug', starts_at, ends_at: null, price: 20, seats: 5, description: 'Text', active: true, ...extra});
  const rows = [row(1, 'Alter Kurs', '2027-01-06T17:00:00Z'), row(2, 'Tanz am Abend', '2027-01-20T17:00:00Z', {ends_at: '2027-01-20T18:30:00Z'}), row(3, 'Salsa', '2027-01-20T19:00:00Z', {seats: 0}),
    row(4, 'Workshop', '2027-01-23T09:00:00Z', {active: false}), row(5, 'Bachata', '2027-01-20T20:00:00Z'), row(6, 'Tango', '2027-01-20T21:00:00Z')];
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => { localStorage.setItem(key, session); localStorage.setItem('sponti_cookie_notice_v2', 'x'); }, ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/provider_course_readiness', {can_publish_courses: true});
  backend.handle('POST', '/rest/v1/rpc/provider_course_participants', [{course_id: id(2), booking_id: 'b', guest_name: 'Mia', guest_email: 'mia@example.com', guest_phone: '', quantity: 2}]);
  backend.handle('POST', /^\/functions\/v1\/.*/, {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Blume', contact_name: 'Test', category: 'Tanz', location: 'Zug', postal_code: '6300', city: 'Zug', phone: ''});
  backend.handle('GET', '/rest/v1/courses', rows.filter((r) => r.active && r.seats).map((r) => ({id: r.id})));
  backend.handle('GET', '/rest/v1/provider_courses', (call) => {
    const own = new URLSearchParams(call.search).get('id') || '';
    return {json: own.startsWith('eq.') ? rows.filter((r) => 'eq.' + r.id === own) : rows};
  });
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="courses"]').click();
  await expect(page.locator('.provider-course-item')).toHaveCount(6);
  await expect(page.locator('[data-board-view="courses"] .spc')).toBeHidden();
  await page.getByRole('button', {name: 'Kalender', exact: true}).click();
  await expect(page.locator('.provider-course-item').first()).toBeHidden();
  const items = page.locator('.spc-item');
  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText('Veröffentlicht');
  await expect(items.first()).toContainText('18:00 – 19:30 · Studio Blume, Zug');
  await expect(items.first()).toContainText('2 gebucht · 5 frei');
  await expect(items.nth(1)).toContainText('Ausgebucht');
  await shot(page, 'anbieterkonto');
  expect(await fits(page)).toBe(true);
  // Der erste Termin hat Buchungen und deshalb zuerst den Knopf «Teilnehmer» in der Liste.
  await items.first().getByRole('button', {name: 'Bearbeiten'}).click();
  await expect(page.locator('[data-course-dialog]')).toBeVisible();
  await expect(page.locator('[data-provider-form="course"] [name="title"]')).toHaveValue('Tanz am Abend');
  await page.locator('[data-course-dialog] .provider-course-dialog-close').click();
  await expect(page.locator('[data-course-dialog]')).toBeHidden();
  await page.getByRole('button', {name: 'Samstag, 23. Januar, 1 Termin'}).click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText('Entwurf');
  await page.getByRole('button', {name: 'Mittwoch, 6. Januar, 1 Termin'}).click();
  await expect(items).toContainText('Vorbei');
  await items.getByRole('button', {name: 'In der Liste öffnen'}).click();
  await expect(page.locator('.provider-course-item').first()).toBeFocused();
  await expect(page.locator('[data-board-view="courses"] .spc')).toBeHidden();
  // Die gewählte Ansicht bleibt nach dem Neuladen.
  await page.getByRole('button', {name: 'Kalender', exact: true}).click();
  await page.reload();
  await page.locator('[data-board-group="courses"]').click();
  await expect(items).toHaveCount(4);
});
