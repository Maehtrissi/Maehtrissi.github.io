import {test, expect} from './fixtures.js';

for (const [name, url, selector] of [
  ['Anbieter anmelden', '/anbieter.html', '[data-provider-form="login"]'],
  ['Kunde anmelden', '/profil.html', '[data-account-form="login"]'],
  ['Kunde registrieren', '/profil.html?mode=register', '[data-account-form="register"]'],
]) {
  test(`Passwort-Auge: ${name}`, async ({page}) => {
    await page.goto(url);
    const form = page.locator(selector);
    const input = form.locator('[name=password]');
    const eye = form.getByRole('button', {name: 'Passwort anzeigen'});
    await input.fill('mein-geheimes-passwort');
    await expect(input).toHaveAttribute('type', 'password');
    await eye.click();
    await expect(input).toHaveAttribute('type', 'text');
    await expect(input).toHaveValue('mein-geheimes-passwort');
    // Das Auge sitzt im Feld, senkrecht in der Mitte.
    const [a, b] = await input.evaluate(el => [el, el.nextElementSibling].map(n => { const r = n.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }));
    expect(Math.abs(a.y + a.height / 2 - b.y - b.height / 2)).toBeLessThan(4);
    expect(b.x + b.width).toBeLessThanOrEqual(a.x + a.width);
    if (process.env.SHOT) await form.screenshot({path: `/tmp/auge-${name.replace(/ /g, '-')}-${page.viewportSize().width}.png`});
    await eye.click();
    await expect(input).toHaveAttribute('type', 'password');
  });
}

test('Passwort-Auge: beim Absenden wird das Passwort wieder verborgen', async ({page, backend}) => {
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  backend.handle('POST', '/auth/v1/token', () => ({status: 400, json: {code: 'invalid_credentials', message: 'Invalid login credentials'}}));
  await page.goto('/anbieter.html');
  const form = page.locator('[data-provider-form="login"]');
  await form.locator('[name=email]').fill('smoke@example.com');
  await form.locator('[name=password]').fill('falsch');
  await form.getByRole('button', {name: 'Passwort anzeigen'}).click();
  await form.getByRole('button', {name: 'Anmelden'}).click();
  await expect(form.locator('[name=password]')).toHaveAttribute('type', 'password');
});
