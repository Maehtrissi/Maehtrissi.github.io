import {build} from 'esbuild';
import {test, expect, makeCourse, futureDate} from './fixtures.js';

const ID = '99999999-2222-4333-8444-555555555555';
const provider = (extra = {}) => ({
  provider_id: ID, company: 'Studio Beispiel', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug',
  website: 'https://www.studio-beispiel.ch/start', about_text: 'Yoga in kleinen Gruppen.', public_email: 'hallo@example.com', public_phone: '+41 79 123 45 67',
  logo_path: null, banner_path: null, photos: [], specialties: [{name: 'Yin Yoga'}], social_links: [{label: 'Instagram', url: 'https://www.instagram.com/beispiel'}, {label: 'Böse', url: 'javascript:alert(1)'}],
  languages: ['Deutsch', 'Englisch'], audiences: ['Ohne Vorkenntnisse'], arrival_info: '5 Minuten ab Bahnhof.', good_to_know: 'Matten sind vorhanden.',
  courses: [1, 2, 3, 4, 5].map((n) => makeCourse({id: '11111111-2222-4333-8444-00000000000' + n, title: 'Kurs ' + n, starts_at: futureDate(n + 2), ends_at: null, seats: n})),
  reviews: [{name: 'Mia', course: 'Kurs 1', rating: 5, review: 'Sehr schöner Abend.', reply: '', created_at: '2026-12-01T10:00:00Z'},
    {name: 'Jan', course: 'Kurs 2', rating: 4, review: '<b>Gut</b> erklärt.', reply: 'Danke!', created_at: '2026-11-01T10:00:00Z'}],
  ...extra,
});

test.describe('Öffentliche Anbieterseite', () => {
  test('zeigt Kurse, Kontakt, Angaben und Bewertungen', async ({page, backend}) => {
    backend.handle('POST', '/rest/v1/rpc/public_provider_page', provider());
    await page.goto('/anbieterprofil.html?id=' + ID);
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Studio Beispiel');
    await expect(page.locator('.pp-facts')).toContainText('★ 4.5 (2 Bewertungen)');
    await expect(page.locator('.pp-course:visible')).toHaveCount(4);
    await expect(page.locator('.pp-course').first()).toHaveAttribute('href', '/kurs.html?id=11111111-2222-4333-8444-000000000001');
    await expect(page.locator('.pp-course').first()).toContainText('Noch 1 Platz');
    await page.getByRole('button', {name: 'Alle 5 Termine anzeigen'}).click();
    await expect(page.locator('.pp-course:visible')).toHaveCount(5);
    const tab = (name) => page.getByRole('tab', {name});
    await expect(page.getByRole('tab')).toHaveText(['Kurse/Workshops', 'Kalender', 'Über uns', 'Gut zu wissen', 'Bewertungen']);
    await expect(page.locator('.pp-details')).toBeHidden();
    await expect(page.getByRole('link', {name: 'Teststrasse 1, 6300 Zug'})).toHaveAttribute('href', /google\.com\/maps/);
    await expect(page.getByRole('link', {name: 'studio-beispiel.ch'})).toBeVisible();
    await expect(page.locator('.pp-socials a')).toHaveCount(1);
    await expect(page.locator('.pp-contact')).toContainText('hallo@example.com');
    await expect(page.locator('.pp-contact')).toContainText('+41 79 123 45 67');
    await tab('Kurse/Workshops').press('ArrowLeft');
    await expect(page).toHaveURL(/#bewertungen$/);
    await expect(page.locator('#bereich-kurse .pp-course').first()).toBeHidden();
    await expect(page.locator('.pp-contact')).toBeVisible();
    await expect(tab('Bewertungen')).toBeFocused();
    await expect(page.locator('.pp-review').first()).toBeVisible();
    await tab('Gut zu wissen').click();
    await expect(page.locator('.pp-details')).toBeVisible();
    await expect(page.locator('.pp-details')).toContainText('Deutsch, Englisch');
    await page.reload();
    await expect(page.locator('.pp-details')).toBeVisible();
    await expect(page.locator('.pp-review').nth(1)).toContainText('<b>Gut</b> erklärt.');
    expect(backend.callsTo('/rest/v1/rpc/public_provider_page')[0].body).toEqual({p_id: ID});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('lässt leere Bereiche weg', async ({page, backend}) => {
    backend.handle('POST', '/rest/v1/rpc/public_provider_page', provider({about_text: '', description: '', specialties: [], social_links: [], languages: [], audiences: [],
      arrival_info: '', good_to_know: '', courses: [], reviews: [], website: '', public_email: null, public_phone: null}));
    await page.goto('/anbieterprofil.html?id=' + ID);
    await expect(page.getByRole('tab')).toHaveText(['Kurse/Workshops', 'Kalender']);
    await expect(page.locator('.pp-contact li')).toHaveText(['AdresseTeststrasse 1, 6300 Zug', 'WebsiteNicht angegeben', 'E-MailNicht angegeben', 'TelefonNicht angegeben']);
    await expect(page.getByRole('link', {name: 'Andere Kurse und Workshops entdecken'})).toBeVisible();
  });

  test('meldet ein nicht öffentliches Profil', async ({page, backend}) => {
    backend.handle('POST', '/rest/v1/rpc/public_provider_page', () => ({json: null}));
    await page.goto('/anbieterprofil.html?id=' + ID);
    await expect(page.getByRole('status')).toHaveText('Dieses Anbieterprofil ist nicht öffentlich verfügbar.');
  });
});

test('Anbieterkonto: neue Angaben werden geladen, gespeichert und in der Vorschau gezeigt', async ({page, backend}) => {
  // Das Profil-Skript lädt Supabase von esm.sh; im Test kommt dieselbe Bibliothek aus node_modules.
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  const row = {...provider(), user_id: ID, contact_name: 'Test Person', phone: ''};
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/public_provider_page', provider());
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', row);
  backend.handle('POST', '/rest/v1/provider_profiles', () => ({status: 201, json: null}));

  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="profile"]').click();
  await page.locator('[data-profile-tab="details"]').click();
  await expect(page.locator('[data-profile-view="details"] input[value="Englisch"]')).toBeChecked();
  await expect(page.locator('[data-profile-view="details"] textarea[name="arrival_info"]')).toHaveValue('5 Minuten ab Bahnhof.');
  await page.locator('[data-profile-view="details"]').getByText('Kinder', {exact: true}).click();
  await page.getByRole('button', {name: 'Änderungen speichern'}).click();
  await expect(page.locator('[data-provider-status]')).toContainText('gespeichert');
  const [save] = backend.callsTo('/rest/v1/provider_profiles').filter((call) => call.method === 'POST');
  expect(save.body).toMatchObject({languages: ['Deutsch', 'Englisch'], audiences: ['Ohne Vorkenntnisse', 'Kinder'], good_to_know: 'Matten sind vorhanden.'});

  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="preview"]').click();
  await expect(page.locator('[data-provider-page-preview] .pp-details')).toContainText('Ohne Vorkenntnisse, Kinder');
  await expect(page.locator('[data-provider-page-preview] .pp-course:visible')).toHaveCount(4);
  await expect(page.locator('[data-provider-page-link]')).toHaveAttribute('href', '/anbieterprofil?id=' + ID);
});
