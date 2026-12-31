import {build} from 'esbuild';
import {test, expect, futureDate} from './fixtures.js';

// Absagen durch den Kursanbieter: Rückfrage mit aktuellen Buchungen, kein stilles Absagen über das Formular.
const ID = '99999999-2222-4333-8444-555555555555', COURSE = '11111111-2222-4333-8444-555555555555';

async function open(page, backend, {ready = true, course = {}, booked = 2} = {}) {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => { localStorage.setItem(key, session); localStorage.setItem('sponti_cookie_notice_v2', 'x'); }, ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  const start = futureDate(7);
  const row = {id: COURSE, provider_id: ID, title: 'Yoga', category: 'Yoga & Meditation', region: 'zug', venue: 'Zug', starts_at: start, ends_at: null, price: 20, seats: 5, description: 'Alt', short_description: 'Alt', instructor: '', meeting_point: '', additional_info: '', accessibility: '', image_url: null, active: true, ...course};
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/provider_course_readiness', {can_publish_courses: ready});
  backend.handle('POST', '/rest/v1/rpc/provider_course_participants', booked ? [{course_id: COURSE, booking_id: 'b', guest_name: 'Mia', guest_email: 'mia@example.com', guest_phone: '', quantity: booked, booked_at: start}] : []);
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio', contact_name: 'Test', category: 'Yoga & Meditation', location: 'Zug', postal_code: '6300', city: 'Zug', phone: ''});
  backend.handle('GET', '/rest/v1/courses', [{id: COURSE}]);
  backend.handle('GET', '/rest/v1/provider_courses', () => ({json: [row]}));
  backend.handle('PATCH', '/rest/v1/provider_courses', () => ready || backend.calls.at(-1).body.active === false ? {json: [{id: COURSE}]} : {status: 403, json: {code: '42501', message: 'new row violates row-level security policy'}});
  backend.handle('DELETE', '/rest/v1/provider_courses', () => ({json: [{id: COURSE}]}));
  const dialogs = [];
  let answer = true;
  page.on('dialog', (d) => { dialogs.push(d.message()); return answer ? d.accept() : d.dismiss(); });
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="courses"]').click();
  await page.locator('[data-board-tab="courses"]').click();
  await expect(page.locator('.sponti-participants-count').first()).toBeVisible();
  return {dialogs, answer: (v) => { answer = v; }, writes: () => backend.calls.filter((c) => ['PATCH', 'DELETE'].includes(c.method) && c.path?.includes('provider_courses') !== false), status: page.locator('[data-provider-status]')};
}
const button = (page, name) => page.locator('.provider-course-item').getByRole('button', {name, exact: true});

test('Termin absagen: Rückfrage nennt Buchungen, erst danach wird abgesagt', async ({page, backend}) => {
  const t = await open(page, backend);
  t.answer(false);
  await button(page, 'Termin absagen').click();
  await expect.poll(() => t.dialogs.length).toBe(1);
  expect(t.dialogs[0]).toContain('2 Plätze gebucht');
  expect(t.dialogs[0]).toContain('voll zurückerstattet');
  expect(t.writes()).toHaveLength(0);
  t.answer(true);
  await button(page, 'Termin absagen').click();
  await expect(t.status).toContainText('Alle Teilnehmenden werden per E-Mail informiert');
  expect(t.writes()).toHaveLength(1);
  expect(t.writes()[0].body.active).toBe(false);
});

test('Löschen fragt genau einmal nach', async ({page, backend}) => {
  const t = await open(page, backend);
  await button(page, 'Löschen').click();
  await expect(t.status).toContainText('Kurs gelöscht. Termin abgesagt.');
  expect(t.dialogs).toHaveLength(1);
  expect(t.dialogs[0]).toContain('löschen und absagen');
});

test('Vergangener Kurs: kein Absagen, Löschen verspricht keine Rückerstattung', async ({page, backend}) => {
  const t = await open(page, backend, {course: {starts_at: '2026-01-10T10:00:00Z'}});
  await expect(page.locator('.provider-course-state')).toHaveText('Vorbei');
  await expect(button(page, 'Termin absagen')).toHaveCount(0);
  await button(page, 'Löschen').click();
  await expect.poll(() => t.dialogs.length).toBe(1);
  expect(t.dialogs[0]).toContain('nichts zurückerstattet');
});

test('Häkchen im Formular ausschalten: Rückfrage vor der Absage', async ({page, backend}) => {
  const t = await open(page, backend);
  const form = page.locator('[data-provider-form="course"]'), save = () => form.evaluate((f) => f.requestSubmit());
  await button(page, 'Bearbeiten').click();
  await expect(form.locator('[name="title"]')).toHaveValue('Yoga');
  await form.evaluate((f) => { f.elements.active.checked = false; });
  t.answer(false);
  await save(); await save(); await save();
  await expect(t.status).toContainText('Dein Kurs bleibt online');
  expect(t.dialogs[0]).toContain('2 Plätze gebucht');
  expect(t.writes()).toHaveLength(0);
});

test('Stripe nicht bereit: Bearbeiten sagt den Kurs nicht ab, Absagen geht trotzdem', async ({page, backend}) => {
  const t = await open(page, backend, {ready: false});
  const form = page.locator('[data-provider-form="course"]'), save = () => form.evaluate((f) => f.requestSubmit());
  await button(page, 'Bearbeiten').click();
  await expect(form.locator('[name="title"]')).toHaveValue('Yoga');
  await form.evaluate((f) => { f.elements.description.value = 'Neu'; });
  await save(); await save(); await save();
  await expect(t.status).toContainText('An deinem Kurs wurde nichts geändert');
  expect(t.dialogs).toHaveLength(0);
  expect(t.writes().every((c) => !('active' in c.body))).toBe(true);
  await form.getByRole('button', {name: 'Abbrechen'}).click();
  await button(page, 'Termin absagen').click();
  await expect(t.status).toContainText('Termin abgesagt.');
});
