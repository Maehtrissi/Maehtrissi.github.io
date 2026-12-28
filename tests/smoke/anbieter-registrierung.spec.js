import {test, expect} from './fixtures.js';

const values = {
  company: 'Smoke-Test Studio',
  contact: 'Test Person',
  location: '6300 Zug, Teststrasse 1',
  email: 'anbieter-smoke@example.com',
  phone: '+41 79 123 45 67',
  offer_type: 'Einzelne Kurse',
  category: 'Yoga & Meditation',
  average_free_seats: '1–3 Plätze',
  message: 'Automatischer Smoke-Test.',
  signup_password: 'sehr-sicheres-passwort-1',
  signup_confirm: 'sehr-sicheres-passwort-1',
};

// Füllt die sichtbaren Felder des aktuellen Schritts aus.
async function fillVisibleStep(form) {
  for (const [name, value] of Object.entries(values)) {
    const field = form.locator(`[name="${name}"]`);
    if (!(await field.isVisible())) continue;
    const tag = await field.evaluate(el => el.tagName);
    if (tag === 'SELECT') await field.selectOption({label: value});
    else if (!(await field.inputValue())) await field.fill(value);
  }
  const beginners = form.locator('[name=audiences][value="Ohne Vorkenntnisse"]'), german = form.locator('[name=languages][value="Deutsch"]');
  if (await beginners.isVisible()) { await beginners.check(); await german.check(); }
  const terms = form.locator('[name=provider_terms_accepted]');
  if (await terms.isVisible()) await terms.check();
}

test.describe('Anbieter-Registrierung', () => {
  test('Anfrage wird mit allen Angaben an Supabase geschickt', async ({page, backend}) => {
    backend.handle('POST', /\/rest\/v1\/rpc\/.*/, []); // Lesende RPCs beim Laden
    backend.handle('POST', '/auth/v1/signup', ({body}) => ({json: {
      id: '99999999-8888-4777-8666-555555555555', aud: 'authenticated', role: 'authenticated',
      email: body.email, identities: [{id: 'x', provider: 'email'}], user_metadata: body.data,
    }}));

    await page.goto('/anbieter.html?mode=register');
    await page.getByRole('button', {name: 'Verstanden'}).click({timeout: 2000}).catch(() => {});
    await page.getByRole('button', {name: /Beitritt starten/}).click();

    const form = page.locator('[data-provider-registration-form]');
    const submit = form.getByRole('button', {name: /Konto erstellen/});
    for (let step = 0; step < 8 && !(await submit.isVisible()); step++) {
      await fillVisibleStep(form);
      await form.getByRole('button', {name: /Weiter/}).click();
    }
    await fillVisibleStep(form);
    await submit.click();

    await expect(form.locator('[data-partner-success]')).toContainText('Bitte bestätige deine E-Mail-Adresse');
    const [call] = backend.callsTo('/auth/v1/signup');
    expect(call.body.email).toBe(values.email);
    expect(call.body.data.provider_application).toMatchObject({
      company: values.company, contact: values.contact, location: values.location,
      phone: values.phone, offer_type: values.offer_type,
      audiences: ['Ohne Vorkenntnisse'], languages: ['Deutsch'],
    });
    expect(call.body.gotrue_meta_security?.captcha_token).toBe('smoke-test-turnstile-token');
  });
});
