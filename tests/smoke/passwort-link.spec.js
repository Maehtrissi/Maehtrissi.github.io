import {test, expect} from './fixtures.js';

for (const [name, url, open, formSelector, status] of [
  ['Anbieterkonto', '/anbieter.html', page => page.getByText('Passwort vergessen oder Link abgelaufen?').click(), '[data-provider-reset-form]', '[data-reset-result]'],
  ['Kundenkonto', '/profil.html', page => page.locator('[data-account-panel="login"] [data-account-mode="reset"]').click(), '[data-account-form="reset"]', '#account-status'],
]) {
  test(`Passwort-Link im ${name}: Hinweis nennt die Adresse und was zu tun ist, wenn nichts ankommt`, async ({page, backend}) => {
    backend.handle('POST', '/auth/v1/recover', {});
    backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
    await page.goto(url);
    await open(page);
    const form = page.locator(formSelector);
    await form.locator('[name=email]').fill('smoke@example.com');
    await form.locator('button').first().click();
    await expect(page.locator(status)).toContainText('smoke@example.com');
    await expect(page.locator(status)).toContainText('anderen E-Mail-Adresse');
    expect(backend.callsTo('/auth/v1/recover')[0].body.email).toBe('smoke@example.com');
    await expect(page.locator(status)).toBeInViewport();
    if (process.env.SHOT) { await page.locator('button', {hasText: 'Verstanden'}).click(); await page.waitForTimeout(800); await page.screenshot({path: `/tmp/${name}-${page.viewportSize().width}.png`}); }
  });
}

test('Abgelaufener Passwort-Link im Anbieterkonto: der Knopf fordert einen neuen Passwort-Link an', async ({page, backend}) => {
  backend.handle('POST', '/auth/v1/recover', {});
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  await page.goto('/anbieter.html#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  const box = page.locator('.account-resend');
  await box.locator('input').fill('smoke@example.com');
  await box.getByRole('button', {name: 'Neuen Passwort-Link senden'}).click();
  await expect(box).toContainText('Passwort-Link an smoke@example.com');
  expect(backend.callsTo('/auth/v1/recover')[0].body.email).toBe('smoke@example.com');
  expect(backend.callsTo('/auth/v1/resend')).toHaveLength(0);
});
