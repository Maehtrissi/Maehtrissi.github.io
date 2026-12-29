import {build} from 'esbuild';
import {test, expect} from './fixtures.js';

const ID = '99999999-2222-4333-8444-555555555555';
const base = {crm_status: 'Live', live_at: '2026-06-01T12:00:00Z', free_until: '2026-08-01T12:00:00Z', tariff_accepted_at: '2026-07-25T12:00:00Z', billing_status: 'paid', billing_card_on_file: false, billing_active: true, free_open: false, billing_paused_at: null, billing_cancel_at: null, billing_next_at: '2099-05-10T12:00:00Z'};
const cases = [
  ['aktiv', {}, 'Zugestimmt', /Nächste Rechnung am 10\. Mai 2099/],
  ['pausiert', {billing_paused_at: '2026-12-01T12:00:00Z', billing_next_at: null}, 'Pausiert', /zurzeit pausiert/],
  ['gekündigt', {billing_cancel_at: '2099-05-10T12:00:00Z', billing_next_at: null}, 'Gekündigt', /endet am 10\. Mai 2099.*bleiben sichtbar und buchbar/],
  ['überfällig', {billing_status: 'overdue'}, 'Zugestimmt', /Eine Rechnung ist noch offen/],
];

for (const [name, row, state, text] of cases) {
  test(`Anbieterkonto: Standard-Tarif ${name}`, async ({page, backend}) => {
    const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
    await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
    const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
    const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
    await page.addInitScript(([key, session]) => localStorage.setItem(key, session), ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
    backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
    backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
    backend.handle('POST', '/rest/v1/rpc/sponti_provider_tariff_status', [{...base, ...row}]);
    backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
    backend.handle('GET', '/auth/v1/user', user);
    backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Beispiel', contact_name: 'Test Person', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', phone: ''});

    await page.goto('/anbieter.html');
    await page.locator('[data-board-tab="security"]').first().click();
    const card = page.locator('#sponti-tariff-card');
    await expect(card.locator('[data-tariff-state]')).toHaveText(state);
    await expect(card).toContainText(text);
    await expect(page.locator('#sponti-tariff-banner')).toBeHidden();
    expect(backend.calls.some((c) => c.path.endsWith('/sponti-billing'))).toBe(false);
  });
}
