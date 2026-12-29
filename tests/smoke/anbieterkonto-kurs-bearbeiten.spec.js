import {build} from 'esbuild';
import {test, expect, futureDate} from './fixtures.js';

// Ändert Sponti einen Kurs im CRM, während der Anbieter das Formular offen hat,
// darf das Speichern des Anbieters diese Änderung nicht zurücksetzen.
const ID = '99999999-2222-4333-8444-555555555555', COURSE = '11111111-2222-4333-8444-555555555555';

test('Kurs bearbeiten: nur geänderte Felder werden gespeichert', async ({page, backend}) => {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  const start = futureDate(7), hour = (iso, h) => new Date(new Date(iso).getTime() + h * 3_600_000).toISOString();
  let row = {id: COURSE, provider_id: ID, title: 'Yoga', category: 'Yoga & Meditation', region: 'zug', venue: 'Zug', starts_at: start, ends_at: hour(start, 1), price: 20, seats: 5, description: 'Alt', short_description: 'Alt', instructor: '', meeting_point: '', additional_info: '', accessibility: '', image_url: null, active: true};
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/provider_course_readiness', {can_publish_courses: true});
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio', contact_name: 'Test', category: 'Yoga & Meditation', location: 'Zug', postal_code: '6300', city: 'Zug', phone: ''});
  backend.handle('GET', '/rest/v1/provider_courses', () => ({json: [row]}));
  backend.handle('PATCH', '/rest/v1/provider_courses', (call) => { row = {...row, ...call.body}; return {json: []}; });

  await page.goto('/anbieter.html');
  const form = page.locator('[data-provider-form="course"]');
  const edit = page.locator('[data-course-list] .provider-course-actions button').first();
  const set = (name, value) => form.evaluate((f, [n, v]) => { f.elements[n].value = v; }, [name, value]);
  const save = () => form.evaluate((f) => f.requestSubmit());
  // Das Formular hat drei Schritte, erst im letzten wird gespeichert.
  const toLastStep = async () => { await save(); await save(); };
  const patches = () => backend.calls.filter((c) => c.method === 'PATCH');
  await expect(edit).toBeAttached();
  await edit.evaluate((b) => b.click());
  await expect(form.locator('[name="title"]')).toHaveValue('Yoga');

  // CRM ändert Datum und Titel, der Anbieter danach nur die Beschreibung.
  const moved = futureDate(20);
  row = {...row, title: 'CRM-Titel', starts_at: moved, ends_at: hour(moved, 1)};
  await set('description', 'Neu');
  await toLastStep();
  await save();
  await expect.poll(() => patches().length).toBe(1);
  expect(Object.keys(patches()[0].body).sort()).toEqual(['description', 'short_description', 'updated_at']);

  // Neu geöffnet zeigt das Formular den Stand aus dem CRM.
  await expect(page.locator('[data-course-editor]')).toBeHidden();
  await edit.evaluate((b) => b.click());
  await expect(form.locator('[name="title"]')).toHaveValue('CRM-Titel');

  // Beide ändern den Termin: zuerst ein Hinweis, beim zweiten Speichern gilt die Wahl des Anbieters.
  const again = futureDate(30), own = futureDate(40).slice(0, 10) + 'T18:00';
  row = {...row, starts_at: again, ends_at: hour(again, 1)};
  await set('starts_at', own);
  await toLastStep();
  await save();
  await expect(page.locator('[data-provider-status]')).toContainText('inzwischen von Sponti');
  expect(patches().length).toBe(1);
  await save();
  await expect.poll(() => patches().length).toBe(2);
  expect(Object.keys(patches()[1].body).sort()).toEqual(['ends_at', 'starts_at', 'updated_at']);
  expect(new Date(patches()[1].body.starts_at).getTime()).toBe(await page.evaluate((v) => new Date(v).getTime(), own));
});
