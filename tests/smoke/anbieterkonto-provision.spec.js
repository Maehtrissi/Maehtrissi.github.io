import {build} from 'esbuild';
import {test, expect} from './fixtures.js';

const ID = '99999999-2222-4333-8444-555555555555';

test('Anbieterkonto: Anteilsrechner mit Reglern', async ({page, backend}) => {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Beispiel', contact_name: 'Test Person', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', phone: ''});

  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="money"]').click();
  await page.locator('[data-board-tab="commission"]').click();
  const calc = page.locator('[data-calc]');
  await expect(calc.locator('[data-out="share"]')).toHaveText('CHF 165.75');
  await calc.locator('#ka-seats').fill('1');
  await calc.locator('#ka-price').fill('15');
  await expect(calc.locator('[data-out="rate"]')).toHaveText('20 %');
  await expect(calc.locator('[data-out="share"]')).toHaveText('CHF 12.00');
  await calc.locator('#ka-price').fill('20');
  await expect(calc.locator('[data-out="share"]')).toHaveText('CHF 16.00');
  await calc.locator('#ka-price').fill('25');
  await expect(calc.locator('[data-out="rate"]')).toHaveText('15 %');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
