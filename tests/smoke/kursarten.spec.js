import {build} from 'esbuild';
import {test, expect} from './fixtures.js';

// Kursarten im Anbieterprofil: Buttons zum Antippen statt Textfelder.
const ID = '99999999-2222-4333-8444-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', user_metadata: {}, app_metadata: {}};

test('Anbieterkonto: Kursarten per Button auswählen', async ({page, backend}) => {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript((session) => {
    localStorage.setItem('sponti-provider-auth', session);
    localStorage.setItem('sponti_cookie_notice_v2', 'x');
  }, JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user}));
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Beispiel', contact_name: 'Test Person', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', phone: '', social_links: [], specialties: [{name: 'tanz', description: ''}, {name: 'Meditationsabende', description: 'Text aus dem CRM'}]});
  backend.handle('POST', '/rest/v1/provider_profiles', () => ({status: 201, json: null}));

  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="profile"]').click();
  await page.locator('[data-profile-tab="description"]').click();
  const group = page.getByRole('group', {name: 'Deine Kursarten'});
  const kind = (name) => group.getByRole('button', {name, exact: true});

  // Gespeichertes ist gewählt, auch eigene Kursarten und andere Gross-/Kleinschreibung.
  await expect(group.getByRole('button')).toHaveCount(6);
  await expect(kind('Tanz')).toHaveAttribute('aria-pressed', 'true');
  await expect(kind('Meditationsabende')).toHaveAttribute('aria-pressed', 'true');
  await expect(kind('Yoga & Meditation')).toHaveAttribute('aria-pressed', 'false');

  await kind('Yoga & Meditation').click();
  await kind('Tanz').click();
  const other = page.getByRole('button', {name: '+ Etwas anderes'});
  await other.click();
  const own = page.getByLabel('Eigene Kursart');
  await expect(own).toBeFocused();
  await own.pressSequentially('blumenbinden');
  await own.press('Enter');
  await expect(kind('Blumenbinden')).toHaveAttribute('aria-pressed', 'true');
  await expect(own).toBeHidden();
  // Getippt, aber nicht hinzugefügt: wird beim Speichern trotzdem übernommen.
  await other.click();
  await own.fill('Kochen');
  if (process.env.SHOT) await page.locator('[data-profile-view="description"]').screenshot({path: `${process.env.SHOT}/${page.viewportSize().width}.png`});
  await page.getByRole('button', {name: 'Änderungen speichern'}).click();
  await expect(page.locator('.sponti-gespeichert.is-visible')).toContainText('gespeichert');

  const saved = backend.calls.filter((c) => c.method !== 'GET' && c.path === '/rest/v1/provider_profiles').at(-1).body;
  expect((Array.isArray(saved) ? saved[0] : saved).specialties).toEqual([
    {name: 'Yoga & Meditation', description: ''},
    {name: 'Meditationsabende', description: 'Text aus dem CRM'},
    {name: 'Blumenbinden', description: ''},
    {name: 'Kochen', description: ''},
  ]);
});
