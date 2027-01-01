import {test, expect} from './fixtures.js';

const RPC = '/rest/v1/rpc/';
const provider = {provider_id: 'aaaaaaaa-1111-4222-8333-444444444444', company: 'Yoga Studio Test'};

async function fillReview(page) {
  const form = page.locator('#review-form');
  await form.locator('[name=name]').fill('Anna Test');
  await form.locator('[name=course]').fill('Yoga am Abend');
  await form.locator('[name=review]').fill('Ein sehr schöner Abend mit tollen Leuten.');
  return form;
}

test('Erfahrung teilen: Sterne sind Pflicht, Anbieter kommt aus der Liste', async ({page, backend}) => {
  backend.handle('POST', RPC + 'list_public_providers', [provider]);
  backend.handle('POST', RPC + 'submit_course_review', {saved: true});
  await page.goto('/erfahrungen');
  const form = await fillReview(page);
  await expect(form.locator('[name=provider_name]')).toBeHidden();
  await form.locator('[name=provider]').selectOption({label: provider.company});
  await form.locator('button[type=submit]').click();
  await expect(form).toContainText('Bitte wähle eine der Optionen aus.');
  expect(backend.callsTo(RPC + 'submit_course_review')).toHaveLength(0);
  await form.getByRole('radio', {name: '4 Sterne'}).check();
  await expect(form).toContainText('Sehr gut');
  await form.locator('button[type=submit]').click();
  await expect(form).toContainText('wurde gespeichert');
  expect(backend.callsTo(RPC + 'submit_course_review')[0].body).toMatchObject({p_rating: 4, p_provider: provider.provider_id, p_provider_name: ''});
  await expect(form.locator('[name=provider]')).toBeVisible();
  await expect(form.locator('[name=provider_name]')).toBeHidden();
});

test('Erfahrung teilen: Anbieter lässt sich von Hand eingeben', async ({page, backend}) => {
  backend.handle('POST', RPC + 'list_public_providers', [provider]);
  backend.handle('POST', RPC + 'submit_course_review', {saved: true});
  await page.goto('/erfahrungen');
  const form = await fillReview(page);
  await form.locator('[name=provider]').selectOption('other');
  await form.locator('[name=provider_name]').fill('Töpferei Muster');
  await form.getByRole('radio', {name: '5 Sterne'}).check();
  await form.locator('button[type=submit]').click();
  await expect(form).toContainText('wurde gespeichert');
  expect(backend.callsTo(RPC + 'submit_course_review')[0].body).toMatchObject({p_rating: 5, p_provider: null, p_provider_name: 'Töpferei Muster'});
});

test('Sponti selbst lässt sich ohne Kurs und Anbieter bewerten', async ({page, backend}) => {
  backend.handle('POST', RPC + 'list_public_providers', [provider]);
  backend.handle('POST', RPC + 'submit_sponti_review', {saved: true});
  await page.goto('/erfahrungen');
  const form = page.locator('#review-form');
  await expect(form.locator('[name=provider]')).toBeVisible();
  await form.getByRole('radio', {name: 'Sponti als Website'}).check();
  for (const name of ['course', 'provider', 'provider_name']) await expect(form.locator(`[name=${name}]`)).toBeHidden();
  await form.locator('[name=name]').fill('Anna Test');
  await form.locator('[name=review]').fill('Schnell gebucht und alles klar erklärt.');
  await form.getByRole('radio', {name: '5 Sterne'}).check();
  if (process.env.SHOT_FORM) await form.screenshot({path: `${process.env.SHOT_FORM}-${test.info().project.name}.png`});
  await form.locator('button[type=submit]').click();
  await expect(form).toContainText('wurde gespeichert');
  expect(backend.callsTo(RPC + 'submit_sponti_review')[0].body).toEqual({p_name: 'Anna Test', p_review: 'Schnell gebucht und alles klar erklärt.', p_rating: 5});
  // Nach dem Absenden steht das Formular wieder auf «Einen Kurs».
  await expect(form.locator('[name=course]')).toBeVisible();
  await expect(form.locator('[name=provider]')).toBeVisible();
});

test('Veröffentlichte Bewertung zeigt Sterne und Kursanbieter', async ({page, backend}) => {
  backend.handle('POST', RPC + 'list_public_providers', []);
  backend.handle('GET', '/rest/v1/course_reviews', [{id: '1', name: 'Anna', course: 'Yoga', review: 'Sehr schöner Kurs.', rating: 4, provider_name: provider.company, course_id: 'c1', reply: ''},
    {id: '2', name: 'Ben', course: 'Tanz', review: 'Hat Spass gemacht.', rating: 5, provider_name: '', course_id: null, reply: ''},
    {id: '3', name: 'Cem', course: 'Sponti', review: 'Einfach zu buchen.', rating: 5, provider_name: '', course_id: null, subject: 'sponti', reply: ''}]);

  await page.goto('/erfahrungen');
  await expect(page.locator('#story-grid')).toContainText('Yoga · ' + provider.company);
  await expect(page.locator('#story-grid').getByLabel('4 von 5 Sternen')).toBeVisible();
  await expect(page.locator('#story-grid').getByText('Über Sponti gebucht')).toHaveCount(1);
  await expect(page.locator('#story-grid')).toContainText('Bewertung zu Sponti');
  // Ohne Anbieter in der Liste bleibt das Textfeld.
  await expect(page.locator('[name=provider_name]')).toBeVisible();
});

test('Kundenkonto: nur besuchte Kurse lassen sich bewerten', async ({page, backend}) => {
  const user = {id: '99999999-8888-4777-8666-555555555555', aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com',
    email_confirmed_at: '2026-01-01T00:00:00Z', identities: [], app_metadata: {}, user_metadata: {name: 'Test Person', sponti_onboarding_complete: true}, created_at: '2026-01-01T00:00:00Z'};
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const session = {access_token: `${b64({alg: 'HS256', typ: 'JWT'})}.${b64({sub: user.id, exp, role: 'authenticated'})}.x`, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user};
  const booking = {starts_at: '2026-01-10T18:00:00Z', venue: 'Zug', price: 25, quantity: 1, status: 'confirmed', booked_at: '2026-01-05T10:00:00Z', provider_name: provider.company, can_review: false, reviewed: false};
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('POST', '/auth/v1/token', session);
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  backend.handle('POST', RPC + 'customer_bookings', [
    {...booking, id: 'b1', course_title: 'Besuchter Kurs', can_review: true},
    {...booking, id: 'b2', course_title: 'Bewerteter Kurs', reviewed: true},
    {...booking, id: 'b3', course_title: 'Stornierter Kurs', status: 'refunded'},
  ]);
  backend.handle('POST', RPC + 'customer_submit_review', {});
  await page.goto('/profil.html');
  const login = page.locator('[data-account-form="login"]');
  if (!await login.isVisible()) await page.locator('[data-account-mode="login"]').first().click();
  await login.locator('[name=email]').fill(user.email);
  await login.locator('[name=password]').fill('sehr-sicheres-passwort-1');
  await login.locator('button[type=submit]').click();
  await page.locator('[data-cboard-group="courses"]').click();
  await page.locator('.booking-archive > summary').click();
  const items = page.locator('.account-bookings li');
  await expect(items).toHaveCount(3);
  await expect(page.getByRole('button', {name: 'Kurs bewerten'})).toHaveCount(1);
  await expect(items.filter({hasText: 'Bewerteter Kurs'})).toContainText('Du hast diesen Kurs bewertet');
  const item = items.filter({hasText: 'Besuchter Kurs'});
  await item.getByRole('button', {name: 'Kurs bewerten'}).click();
  await expect(item).toContainText('Kursanbieter: ' + provider.company);
  await item.getByRole('radio', {name: '5 Sterne'}).check();
  await item.locator('textarea').fill('Hat mir sehr gut gefallen!');
  if (process.env.SHOT) await item.screenshot({path: `${process.env.SHOT}-${test.info().project.name}.png`});
  await item.getByRole('button', {name: 'Bewertung senden'}).click();
  await expect(item).toContainText('Danke für deine Bewertung!');
  expect(backend.callsTo(RPC + 'customer_submit_review')[0].body).toEqual({p_booking_id: 'b1', p_rating: 5, p_text: 'Hat mir sehr gut gefallen!', p_name: ''});
});
