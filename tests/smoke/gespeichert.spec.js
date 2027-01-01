import {build} from 'esbuild';
import {test, expect, makeCourse} from './fixtures.js';

// Nach dem Speichern erscheint im sichtbaren Bildschirm eine Bestätigung (sponti-gespeichert.js).
const ID = '99999999-2222-4333-8444-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', user_metadata: {}, app_metadata: {}};

async function signIn(page, backend, storageKey) {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => {
    localStorage.setItem(key, session);
    localStorage.setItem('sponti_cookie_notice_v2', 'x');
  }, [storageKey, JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('GET', '/auth/v1/user', user);
}
const toast = (page) => page.locator('.sponti-gespeichert.is-visible');
async function expectToast(page, text, shot) {
  await expect(toast(page)).toContainText(text);
  await expect(toast(page)).toBeInViewport({ratio: 1});
  if (process.env.SHOT && shot) { await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT}/${shot}-${page.viewportSize().width}.png`}); }
}

async function provider(page, backend) {
  await signIn(page, backend, 'sponti-provider-auth');
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Beispiel', contact_name: 'Test Person', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', phone: '', social_links: [{label: 'Instagram', url: 'https://www.instagram.com/beispiel'}]});
  backend.handle('POST', '/rest/v1/provider_profiles', () => ({status: 201, json: null}));
}

test('Anbieterkonto: Profil speichern', async ({page, backend}) => {
  await provider(page, backend);
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="profile"]').click();
  await page.locator('[data-profile-tab="details"]').click();
  await expect(toast(page)).toHaveCount(0);
  const save = page.getByRole('button', {name: 'Änderungen speichern'});
  await save.click();
  await expectToast(page, 'Dein Anbieterprofil wurde gespeichert.', 'anbieter-profil');
  await toast(page).click();
  await expect(toast(page)).toHaveCount(0);

  // Ungültiger Link: Der Rest wird gespeichert, die Meldung sagt aber, was fehlt.
  const link = page.locator('[data-provider-social-links] [data-provider-extra="url"]');
  await link.evaluate((el) => { el.value = 'https://www.example.com/'; });
  await save.click();
  await expectToast(page, 'Mindestens ein Link wurde nicht gespeichert');
  await expect(toast(page)).toHaveClass(/is-partly/);
  await link.evaluate((el) => { el.value = 'https://www.instagram.com/neu'; });
  await save.click();
  await expect(toast(page)).not.toHaveClass(/is-partly/);
  await expect(toast(page)).toHaveText('Dein Anbieterprofil wurde gespeichert.');

  await toast(page).click();
  backend.handle('POST', '/rest/v1/provider_profiles', () => ({status: 500, json: {message: 'kaputt'}}));
  await save.click();
  await expect(page.locator('[data-provider-status]')).toHaveClass(/is-error/);
  await expect(toast(page)).toHaveCount(0);
});

test('Anbieterkonto: Kurs deaktivieren und Zustimmung ändern', async ({page, backend}) => {
  await provider(page, backend);
  backend.handle('GET', '/rest/v1/provider_courses', [{...makeCourse({category: 'Yoga & Meditation'}), provider_id: ID, active: true, ends_at: null, image_url: null}]);
  backend.handle('PATCH', '/rest/v1/provider_courses', () => ({json: null}));
  backend.handle('POST', '/rest/v1/rpc/sponti_provider_consent_status', [{agb_version: '1', current_agb: '1', agb_accepted_at: '2026-12-01T10:00:00Z', media_consent: null, media_consent_at: null}]);
  backend.handle('POST', '/rest/v1/rpc/sponti_provider_set_media_consent', () => ({json: '2026-12-28T10:00:00Z'}));
  await page.goto('/anbieter.html');
  await page.locator('#sponti-media-banner').getByRole('button', {name: 'Nein, danke'}).click();
  await expectToast(page, 'Gespeichert: Sponti verwendet deine Inhalte nicht für Werbung.');
  await page.locator('[data-board-group="courses"]').click();
  await page.locator('[data-board-tab="courses"]').click();
  await page.getByRole('button', {name: 'Deaktivieren', exact: true}).click();
  await expectToast(page, 'Kurs wurde deaktiviert.', 'anbieter-kurs');
});

test('Kundenkonto: Angaben, Benachrichtigungen und Passwort speichern', async ({page, backend}) => {
  await signIn(page, backend, 'sponti-customer-auth');
  const profile = {saved: true, name: 'Mia Muster', phone: '', interest: '', channel: 'E-Mail'};
  backend.handle('POST', '/rest/v1/rpc/customer_profile', profile);
  backend.handle('POST', '/rest/v1/rpc/save_course_preferences', {});
  backend.handle('POST', '/rest/v1/rpc/sponti_marketing_preferences', {weekly_courses: false, newsletter: true});
  backend.handle('PUT', '/auth/v1/user', user);
  await page.goto('/profil.html');
  await page.locator('[data-cboard-group="profile"]').click();
  await expect(page.locator('[data-account-form="profile"] [name=first_name]')).toHaveValue('Mia');
  await expect(toast(page)).toHaveCount(0);
  await page.getByRole('button', {name: 'Einstellungen speichern', exact: true}).click();
  await expectToast(page, 'Deine Einstellungen wurden gespeichert.', 'kunde-profil');

  await page.locator('[data-cboard-tab="preferences"]').click();
  await page.locator('[data-account-form="preferences"] [name=channel]').selectOption('E-Mail');
  await page.getByRole('button', {name: 'Kursinteressen & Zustellung speichern'}).click();
  await expectToast(page, /Kursinfos-Einstellungen wurden gespeichert|Auswahl wurde gespeichert/);
  await toast(page).click();
  await page.locator('[data-marketing-save]').click();
  await expectToast(page, 'Deine Auswahl wurde gespeichert. Du kannst sie jederzeit ändern.');

  await page.locator('[data-cboard-tab="security"]').click();
  const form = page.locator('[data-account-form="password"]');
  await form.locator('[name=password]').fill('ein-sicheres-passwort-1');
  await form.locator('[name=confirm]').fill('ein-sicheres-passwort-1');
  await form.getByRole('button', {name: 'Passwort speichern'}).click();
  await expectToast(page, 'Dein Passwort wurde geändert.');
});

test('Favorit speichern und entfernen', async ({page, backend}) => {
  await signIn(page, backend, 'sponti-customer-auth');
  const course = makeCourse();
  backend.handle('GET', '/rest/v1/courses', [course]);
  backend.handle('POST', '/rest/v1/course_favorites', () => ({status: 201, json: null}));
  backend.handle('DELETE', '/rest/v1/course_favorites', () => ({json: null}));
  await page.goto('/kurs.html?id=' + course.id);
  const heart = page.locator('[data-favorite-id]').first();
  await heart.click();
  await expectToast(page, 'In deinen Favoriten gespeichert.', 'favorit');
  await heart.click();
  await expectToast(page, 'Aus deinen Favoriten entfernt.');
});
