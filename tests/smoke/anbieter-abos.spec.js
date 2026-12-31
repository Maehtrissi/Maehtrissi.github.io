import {build} from 'esbuild';
import {test, expect} from './fixtures.js';

// Abos, die Kursanbieter ihren eigenen Kunden verkaufen: erfassen im Konto, sehen auf /anbieterprofil.
const ID = '99999999-2222-4333-8444-555555555555';
const pass = (n, extra = {}) => ({id: `11111111-2222-4333-8444-00000000000${n}`, name: '10er-Abo Yoga', price: 220, billing: 'once', entries: 10, validity: '6 Monate ab Kauf', description: 'Gültig für alle Yogakurse.', buy_url: '', on_site: false, active: true, ...extra});
const profile = (extra = {}) => ({provider_id: ID, user_id: ID, company: 'Studio Blume', contact_name: 'Test', phone: '', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', website: '',
  public_email: 'hallo@example.com', public_phone: '', photos: [], specialties: [], social_links: [], languages: [], audiences: [], courses: [], reviews: [], ...extra});
const shot = async (target, name) => { if (process.env.SHOT_NEU) await target.screenshot({path: `${process.env.SHOT_NEU}/${name}-${test.info().project.name}.png`}); };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function open(page, backend, {rows = [], own = profile()} = {}) {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => { localStorage.setItem(key, session); localStorage.setItem('sponti_cookie_notice_v2', 'x'); }, ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/public_provider_page', own);
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', own);
  // Kleine Nachbildung der Tabelle.
  const path = '/rest/v1/provider_passes', hit = (call) => rows.findIndex((r) => call.search.includes(r.id));
  backend.handle('GET', path, (call) => ({json: rows.filter((r) => r.active || !call.search.includes('active=eq.true'))}));
  backend.handle('POST', path, (call) => { rows.push({...pass(rows.length + 1), ...call.body}); return {status: 201, json: [{id: 'x'}]}; });
  backend.handle('PATCH', path, (call) => { Object.assign(rows[hit(call)], call.body); return {json: [{id: 'x'}]}; });
  backend.handle('DELETE', path, (call) => { rows.splice(hit(call), 1); return {json: [{id: 'x'}]}; });
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); return d.accept(); });
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="courses"]').click();
  await page.locator('[data-board-tab="passes"]').click();
  return {rows, dialogs, box: page.locator('[data-provider-passes]'), dialog: page.locator('[data-pass-dialog]'), toast: page.locator('.sponti-gespeichert')};
}

test('Anbieterkonto: Abo erfassen, bearbeiten, ausblenden und löschen', async ({page, backend}) => {
  const {rows, dialogs, box, dialog, toast} = await open(page, backend);
  await expect(box).toContainText('Noch keine Abos erfasst.');
  await box.getByRole('button', {name: 'Neues Abo erfassen'}).click();
  await dialog.getByLabel('Name des Abos').fill('10er-Abo Yoga');
  await dialog.getByLabel('Preis (CHF)').fill('220');
  await dialog.getByLabel('Anzahl Eintritte').fill('10');
  await dialog.getByLabel('Gültigkeit').fill('6 Monate ab Kauf');
  await dialog.getByLabel('Beschreibung').fill('Gültig für alle Yogakurse. Nicht übertragbar.');
  await dialog.getByLabel('Link zum Kaufen').fill('https://www.studio-blume.ch/abos');
  await dialog.getByLabel('Kann vor Ort gekauft werden').check();
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await shot(page, 'abo-fenster');
  await dialog.getByRole('button', {name: 'Abo speichern'}).click();
  await expect(dialog).toBeHidden();
  await expect(toast).toContainText('Abo gespeichert.');
  expect(rows[0]).toMatchObject({name: '10er-Abo Yoga', price: 220, billing: 'once', entries: 10, buy_url: 'https://www.studio-blume.ch/abos', on_site: true, active: true});
  await page.route('https://wa.me/**', (route) => route.abort());
  const contact = box.locator('[data-pass-whatsapp]');
  await contact.click();
  expect(decodeURIComponent(await contact.getAttribute('href'))).toContain('Anbieter: Studio Blume\nAbos: 10er-Abo Yoga');
  await expect(box.locator('.provider-course-item')).toContainText('CHF 220 · 10 Eintritte · Gültigkeit: 6 Monate ab Kauf');
  expect(await fits(page)).toBe(true);
  await page.waitForTimeout(300);
  await shot(page.locator('.sponti-provider-dashboard'), 'abo-liste');

  await box.getByRole('button', {name: 'Bearbeiten: 10er-Abo Yoga'}).click();
  await dialog.getByLabel('Preis (CHF)').fill('89.5');
  await dialog.getByLabel('Zahlung').selectOption('month');
  await dialog.getByLabel('Anzahl Eintritte').fill('');
  await dialog.getByRole('button', {name: 'Abo speichern'}).click();
  await expect(box.locator('.provider-course-item')).toContainText('CHF 89.50 pro Monat');
  expect(rows[0].entries).toBe(null);

  // Vorschau zieht ohne Neuladen nach.
  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="preview"]').click();
  await page.locator('[data-provider-page-preview]').getByRole('tab', {name: 'Abos'}).click();
  await expect(page.locator('[data-provider-page-preview] .pp-pass')).toContainText('CHF 89.50pro Monat');

  await page.locator('[data-board-group="courses"]').click();
  await page.locator('[data-board-tab="passes"]').click();
  await box.getByRole('button', {name: 'Ausblenden: 10er-Abo Yoga'}).click();
  await expect(box.locator('.provider-course-state')).toHaveText('Ausgeblendet');
  await expect(page.locator('[data-provider-page-preview] .pp-pass')).toHaveCount(0);
  await box.getByRole('button', {name: 'Löschen: 10er-Abo Yoga'}).click();
  await expect(box.locator('.provider-course-item')).toHaveCount(0);
  await expect(toast).toContainText('Abo gelöscht.');
  expect(dialogs).toHaveLength(1);
});

test('Anbieterkonto: Fehler im Fenster, Rückfrage beim Schliessen, Hinweis ohne Kontakt', async ({page, backend}) => {
  const {box, dialog, dialogs} = await open(page, backend, {rows: [pass(1)], own: profile({public_email: ''})});
  await expect(box.locator('[data-pass-contact]')).toBeVisible();
  backend.handle('PATCH', '/rest/v1/provider_passes', () => ({status: 400, json: {message: 'x'}}));
  await box.getByRole('button', {name: /^Bearbeiten/}).click();
  await expect(dialog.getByLabel('Name des Abos')).toHaveValue('10er-Abo Yoga');
  await dialog.getByLabel('Name des Abos').fill('Neu');
  await dialog.getByRole('button', {name: 'Abo speichern'}).click();
  await expect(dialog.getByRole('alert')).toContainText('konnte nicht gespeichert werden');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(dialogs[0]).toContain('Änderungen verwerfen?');
  await box.getByRole('link', {name: 'Zu den Kontodaten'}).click();
  await expect(page.locator('[name="public_email"]')).toBeVisible();
});

test('Öffentliches Profil zeigt Abos mit Anfrage beim Anbieter', async ({page, backend}) => {
  backend.handle('POST', '/rest/v1/rpc/public_provider_page', profile({passes: [pass(1), pass(2, {name: 'Monatsabo <b>x</b>', price: 89.5, billing: 'month', entries: null, validity: '', description: ''}), pass(3, {name: 'Jahresabo', buy_url: 'https://www.studio-blume.ch/abos', on_site: true})]}));
  await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
  await page.goto('/anbieterprofil.html?id=' + ID + '#abos');
  await expect(page.getByRole('tab')).toHaveText(['Kurse/Workshops', 'Kalender', 'Abos']);
  const rows = page.locator('.pp-pass');
  await expect(rows.first()).toContainText('10 Eintritte · Gültigkeit: 6 Monate ab Kauf');
  await expect(rows.nth(1)).toContainText('Monatsabo <b>x</b>');
  await expect(rows.nth(1)).toContainText('CHF 89.50pro Monat');
  const href = await rows.first().getByRole('link', {name: 'Abo anfragen: 10er-Abo Yoga'}).getAttribute('href');
  expect(href).toMatch(/^mailto:hallo@example\.com\?subject=/);
  expect(decodeURIComponent(href)).toContain('Abo «10er-Abo Yoga»');
  await expect(rows.nth(2)).toContainText('Vor Ort erhältlich');
  await expect(rows.nth(2).getByRole('link', {name: /^Abo kaufen/})).toHaveAttribute('href', 'https://www.studio-blume.ch/abos');
  expect(await fits(page)).toBe(true);
  await shot(page.locator('.pp'), 'abo-profil');
});
