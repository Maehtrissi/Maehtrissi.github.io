import {test, expect} from './fixtures.js';

const fakeUser = (email, extra = {}) => ({
  id: '99999999-8888-4777-8666-555555555555', aud: 'authenticated', role: 'authenticated', email,
  email_confirmed_at: null, identities: [{id: 'x', provider: 'email'}], user_metadata: {},
  created_at: new Date().toISOString(), ...extra,
});

test.describe('Kunden-Registrierung', () => {
  test('Registrierung sendet die Daten an Supabase und zeigt den Bestätigungshinweis', async ({page, backend}) => {
    backend.handle('POST', '/auth/v1/signup', ({body}) => ({json: fakeUser(body.email)}));

    await page.goto('/profil.html?mode=register');
    const form = page.locator('[data-account-form="register"]');
    await expect(form).toBeVisible();
    await form.locator('[name=first_name]').fill('Test');
    await form.locator('[name=last_name]').fill('Person');
    await form.locator('[name=email]').fill('smoke@example.com');
    await form.locator('[name=password]').fill('sehr-sicheres-passwort-1');
    await form.locator('[name=customer_terms_accepted]').check();
    await form.locator('button[type=submit]').click();

    await expect(page.locator('#account-status')).toContainText('Prüfe dein E-Mail-Postfach');
    const [call] = backend.callsTo('/auth/v1/signup');
    expect(call.body.email).toBe('smoke@example.com');
    expect(call.body.data?.name).toBe('Test Person');
    expect(call.body.gotrue_meta_security?.captcha_token).toBe('smoke-test-turnstile-token');
  });

  test('Registrierung ohne AGB-Häkchen wird nicht abgeschickt', async ({page, backend}) => {
    await page.goto('/profil.html?mode=register');
    const form = page.locator('[data-account-form="register"]');
    await form.locator('[name=first_name]').fill('Test');
    await form.locator('[name=last_name]').fill('Person');
    await form.locator('[name=email]').fill('smoke@example.com');
    await form.locator('[name=password]').fill('sehr-sicheres-passwort-1');
    await form.locator('button[type=submit]').click();
    await page.waitForTimeout(300);
    expect(backend.callsTo('/auth/v1/signup')).toHaveLength(0);
  });
});
