import {test, expect} from './fixtures.js';

const ID = '99999999-8888-4777-8666-555555555555';
const makeToken = aal => ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800, aal, amr: [{method: 'otp', timestamp: 1}]}), 'x']
  .map(part => Buffer.from(part).toString('base64url')).join('.');
const makeUser = mfa => ({id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {},
  factors: mfa ? [{id: 'faktor-1', factor_type: 'totp', status: 'verified', friendly_name: 'App', created_at: '', updated_at: ''}] : []});

async function openPasswordForm(page, backend, user) {
  await page.addInitScript(([session]) => {
    localStorage.setItem('sponti-provider-auth', session);
    localStorage.setItem('sponti_cookie_notice_v2', 'x');
  }, [JSON.stringify({access_token: makeToken('aal1'), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Test', contact_name: 'Test Person', phone: '', location: 'Zug', category: 'Tanz'});
  backend.handle('PUT', '/auth/v1/user', user);
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="profile"]').click();
  await page.locator('[data-board-tab="security"]').click();
  const form = page.locator('[data-provider-password-form]');
  await form.locator('[name=password]').fill('ein-sicheres-passwort-1');
  await form.locator('[name=confirm]').fill('ein-sicheres-passwort-1');
  await form.getByRole('button', {name: 'Passwort speichern'}).click();
  return form;
}

test('Passwort ändern mit Zwei-Faktor-Konto: fragt den Code ab und speichert danach', async ({page, backend}) => {
  const user = makeUser(true);
  backend.handle('POST', '/auth/v1/factors/faktor-1/challenge', {id: 'challenge-1', type: 'totp', expires_at: 4102444800});
  backend.handle('POST', '/auth/v1/factors/faktor-1/verify', ({body}) => body.code === '123456'
    ? {json: {access_token: makeToken('aal2'), refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user}}
    : {status: 422, json: {code: 'mfa_verification_failed', message: 'Invalid TOTP code entered'}});

  const form = await openPasswordForm(page, backend, user);
  const status = page.locator('[data-provider-status]');
  await expect(status).toContainText('Zwei-Faktor-Code');
  const code = form.locator('[name=mfa_code]');
  await expect(code).toBeFocused();
  if (process.env.SHOT) { await page.waitForTimeout(900); await page.screenshot({path: `/tmp/mfa-${page.viewportSize().width}.png`}); }
  const updates = () => backend.callsTo('/auth/v1/user').filter(call => call.method === 'PUT');
  expect(updates()).toHaveLength(0);

  await code.fill('000000');
  await form.getByRole('button', {name: 'Passwort speichern'}).click();
  await expect(status).toContainText('Der Code stimmt nicht');
  expect(updates()).toHaveLength(0);

  await code.fill('123 456');
  await form.getByRole('button', {name: 'Passwort speichern'}).click();
  await expect(status).toContainText('Dein Passwort wurde gespeichert');
  expect(updates()).toHaveLength(1);
  await expect(code).toHaveCount(0);
});

test('Passwort ändern ohne Zwei-Faktor-Konto: speichert direkt', async ({page, backend}) => {
  const form = await openPasswordForm(page, backend, makeUser(false));
  await expect(page.locator('[data-provider-status]')).toContainText('Dein Passwort wurde gespeichert');
  await expect(form.locator('[name=mfa_code]')).toHaveCount(0);
});
