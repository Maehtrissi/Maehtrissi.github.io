import {test, expect} from './fixtures.js';

const RPC = '/rest/v1/rpc/';
const provider = {provider_id: 'aaaaaaaa-1111-4222-8333-444444444444', company: 'Yoga Studio Test'};

test('Kundenkonto: abgesagter Kurs zeigt die laufende Rückerstattung', async ({page, backend}) => {
  const user = {id: '99999999-8888-4777-8666-555555555555', aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com',
    email_confirmed_at: '2026-01-01T00:00:00Z', identities: [], app_metadata: {}, user_metadata: {name: 'Test Person', sponti_onboarding_complete: true}, created_at: '2026-01-01T00:00:00Z'};
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const session = {access_token: `${b64({alg: 'HS256', typ: 'JWT'})}.${b64({sub: user.id, exp, role: 'authenticated'})}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user};
  const booking = {starts_at: new Date(Date.now() + 5 * 864e5).toISOString(), venue: 'Zug', price: 25, quantity: 1, status: 'confirmed', booked_at: '2026-01-05T10:00:00Z', provider_name: provider.company, can_review: false, reviewed: false};
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('POST', '/auth/v1/token', session);
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  backend.handle('POST', RPC + 'customer_bookings', [
    {...booking, id: 'b1', course_title: 'Abgesagter Kurs', status: 'course_cancelled', moved: true},
    {...booking, id: 'b2', course_title: 'Laufender Kurs', moved: false},
  ]);
  await page.goto('/profil.html');
  const login = page.locator('[data-account-form="login"]');
  if (!await login.isVisible()) await page.locator('[data-account-mode="login"]').first().click();
  await login.locator('[name=email]').fill(user.email);
  await login.locator('[name=password]').fill('sehr-sicheres-passwort-1');
  await login.locator('button[type=submit]').click();
  // Startseite des Kontos: nur die laufende Buchung, nicht die abgesagte.
  const next = page.locator('#sponti-overview-bookings');
  await expect(next.locator('li')).toHaveCount(1);
  await expect(next).toContainText('Laufender Kurs');
  await expect(next).toContainText('Zug · 1 Platz');
  if (process.env.SHOT) await next.locator('xpath=..').screenshot({path: `${process.env.SHOT}-start-${test.info().project.name}.png`});
  await page.locator('[data-cboard-group="courses"]').click();
  await page.locator('.booking-archive > summary').click();
  const items = page.locator('.account-bookings li');
  await expect(items).toHaveCount(2);
  const item = items.filter({hasText: 'Abgesagter Kurs'});
  await expect(item).toContainText('Kurs abgesagt, Rückerstattung läuft');
  await expect(item.getByRole('button')).toHaveCount(0);
  await expect(items.filter({hasText: 'Laufender Kurs'}).getByRole('button', {name: /Stornieren/})).toHaveCount(1);
  if (process.env.SHOT) await page.locator('[data-bookings-list]').screenshot({path: `${process.env.SHOT}-${test.info().project.name}.png`});
});
