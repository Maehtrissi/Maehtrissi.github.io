import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {test, expect, futureDate} from './fixtures.js';

// Anbieterkonto: Kurs kopieren, Serie gemeinsam ändern, Verdienst, Antworten auf Bewertungen, Hilfe.
const ID = '99999999-2222-4333-8444-555555555555', SERIES = '77777777-2222-4333-8444-555555555555';
const course = (n, days, extra = {}) => ({id: `11111111-2222-4333-8444-00000000000${n}`, provider_id: ID, series_id: SERIES, title: 'Yoga', category: 'Yoga & Meditation', region: 'zug', venue: 'Zug', starts_at: futureDate(days), ends_at: null, price: 20, seats: 5, description: 'Alt', short_description: 'Alt', instructor: '', meeting_point: '', additional_info: '', accessibility: '', image_url: null, for_kids: false, for_two: false, active: true, ...extra});

async function open(page, backend, {rows = [course(1, 7), course(2, 14), course(3, 21)], rpc = {}} = {}) {
  const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
  await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
  const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
  const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
  await page.addInitScript(([key, session]) => { localStorage.setItem(key, session); localStorage.setItem('sponti_cookie_notice_v2', 'x'); }, ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  for (const [name, reply] of Object.entries(rpc)) backend.handle('POST', '/rest/v1/rpc/' + name, reply);
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/provider_course_readiness', {can_publish_courses: true});
  backend.handle('POST', '/rest/v1/rpc/provider_course_participants', [{course_id: rows[1]?.id, booking_id: 'b', guest_name: 'Mia', guest_email: 'mia@example.com', guest_phone: '', quantity: 2, booked_at: futureDate(-1)}]);
  backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {});
  backend.handle('POST', '/rest/v1/provider_courses', {});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Blume', contact_name: 'Test', category: 'Yoga & Meditation', location: 'Zug', postal_code: '6300', city: 'Zug', phone: ''});
  backend.handle('GET', '/rest/v1/courses', rows.map((r) => ({id: r.id})));
  backend.handle('GET', '/rest/v1/provider_courses', (call) => {
    const query = new URLSearchParams(call.search), own = query.get('id') || '';
    if (own.startsWith('eq.')) return {json: rows.filter((r) => 'eq.' + r.id === own)};
    if (own.startsWith('neq.')) return {json: rows.filter((r) => 'neq.' + r.id !== own)};
    return {json: rows};
  });
  backend.handle('PATCH', '/rest/v1/provider_courses', (call) => ({json: rows.filter((r) => call.search.includes(r.id)).map((r) => ({id: r.id}))}));
  const dialogs = [];
  let answer = true;
  page.on('dialog', (d) => { dialogs.push(d.message()); return answer ? d.accept() : d.dismiss(); });
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="courses"]').click();
  await expect(page.locator('.provider-course-item')).toHaveCount(rows.length);
  const form = page.locator('[data-provider-form="course"]');
  return {form, dialogs, answer: (v) => { answer = v; }, status: page.locator('[data-provider-status]'),
    set: (values) => form.evaluate((f, v) => { for (const [k, x] of Object.entries(v)) f.elements[k].value = x; }, values),
    save: async (times = 3) => { for (let i = 0; i < times; i++) await form.evaluate((f) => f.requestSubmit()); },
    patches: () => backend.calls.filter((c) => c.method === 'PATCH')};
}
const item = (page, n) => page.locator('.provider-course-item').nth(n);
const shot = async (target, name) => { if (process.env.SHOT_NEU) await target.screenshot({path: `${process.env.SHOT_NEU}/${name}-${test.info().project.name}.png`}); };
const local = (page, iso) => page.evaluate((v) => { const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); }, iso);

test('Serie: Preis und Uhrzeit für alle Termine, Datum bleibt pro Termin', async ({page, backend}) => {
  const rows = [course(1, 7), course(2, 14), course(3, 21)];
  const t = await open(page, backend, {rows});
  await item(page, 0).getByRole('button', {name: 'Bearbeiten'}).click();
  const all = t.form.getByLabel('Für alle 3 kommenden Termine');
  await expect(all).toBeVisible();
  await expect(t.form.getByLabel('Nur für diesen Termin')).toBeChecked();
  await all.check();
  await shot(page.locator('[data-course-editor]'), 'serie');
  const day = (await local(page, rows[0].starts_at)).slice(0, 10);
  await t.set({price: '25', starts_at: day + 'T19:30', ends_at: '20:30', seats: '9'});
  t.answer(false);
  await t.save();
  await expect(t.status).toContainText('Nichts gespeichert');
  expect(t.patches()).toHaveLength(0);
  expect(t.dialogs[0]).toContain('3 Termine ändern?');
  expect(t.dialogs[0]).toContain('Preis, Uhrzeit');
  expect(t.dialogs[0]).toContain('1 Termin hat Buchungen');
  t.answer(true);
  await t.save(1);
  await expect(t.status).toHaveText('3 Termine aktualisiert.');
  const [shared, second, third, own] = t.patches();
  expect(Object.keys(shared.body).sort()).toEqual(['price', 'updated_at']);
  expect(shared.search).not.toContain(rows[0].id);
  for (const [patch, row] of [[second, rows[1]], [third, rows[2]]]) {
    expect(patch.search).toContain(row.id);
    expect(await local(page, patch.body.starts_at)).toBe((await local(page, row.starts_at)).slice(0, 10) + 'T19:30');
    expect(new Date(patch.body.ends_at) - new Date(patch.body.starts_at)).toBe(3_600_000);
    expect('seats' in patch.body).toBe(false);
  }
  expect(own.body).toMatchObject({price: 25, seats: 9});
});

test('Serie: ohne Auswahl ändert sich nur der geöffnete Termin', async ({page, backend}) => {
  const t = await open(page, backend);
  await item(page, 0).getByRole('button', {name: 'Bearbeiten'}).click();
  await expect(t.form.getByLabel('Für alle 3 kommenden Termine')).toBeVisible();
  await t.set({price: '25'});
  await t.save();
  await expect(t.status).toHaveText('Kurs aktualisiert.');
  expect(t.patches()).toHaveLength(1);
  expect(t.dialogs).toHaveLength(0);
});

test('Kurs kopieren legt einen neuen Kurs mit vollen Plätzen an', async ({page, backend}) => {
  const rows = [course(1, 7), course(2, 14)];
  const t = await open(page, backend, {rows});
  await item(page, 1).getByRole('button', {name: 'Kopieren', exact: true}).click();
  await expect(page.locator('[data-course-editor-title]')).toHaveText('Kurs kopieren.');
  await expect(t.form.getByText('Alle Angaben sind übernommen')).toBeVisible();
  await expect(t.form.locator('.provider-course-scope')).toBeHidden();
  await expect(t.form.locator('[name="title"]')).toHaveValue('Yoga');
  await expect(t.form.locator('[name="seats"]')).toHaveValue('7');
  await t.save();
  await expect(t.status).toHaveText('Kurs veröffentlicht.');
  const sent = backend.calls.find((c) => c.method === 'POST' && c.path === '/rest/v1/provider_courses').body;
  expect(sent).toMatchObject({title: 'Yoga', price: 20, seats: 7, active: true});
  expect('id' in sent || 'series_id' in sent).toBe(false);
  expect((await local(page, sent.starts_at)).slice(11)).toBe((await local(page, rows[1].starts_at)).slice(11));
  expect(new Date(sent.starts_at) > new Date(rows[1].starts_at)).toBe(true);
  expect(t.patches()).toHaveLength(0);
  // Danach ist ein neuer Kurs wieder leer.
  await page.locator('[data-new-course]').click();
  await expect(t.form.locator('[name="title"]')).toHaveValue('');
  await expect(t.form.getByText('Alle Angaben sind übernommen')).toBeHidden();
});

test('Kursformular öffnet sich als Fenster, die Liste bleibt an ihrem Platz', async ({page, backend}) => {
  const t = await open(page, backend);
  const dialog = page.locator('[data-course-dialog]'), title = t.form.locator('[name="title"]');
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  const edit = () => item(page, 2).getByRole('button', {name: 'Bearbeiten'}).click();
  await edit();
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => d.matches(':modal'))).toBe(true);
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await shot(page, 'fenster');
  const opened = await height();
  // Ohne Änderung schliesst es ohne Rückfrage, mit Änderung erst nach Bestätigung.
  await dialog.getByRole('button', {name: 'Schliessen'}).click();
  await expect(dialog).toBeHidden();
  await expect.poll(height).toBe(opened);
  expect(t.dialogs).toHaveLength(0);
  await edit();
  await title.fill('Yoga am Morgen');
  t.answer(false);
  await page.keyboard.press('Escape');
  await expect.poll(() => t.dialogs.length).toBe(1);
  await expect(dialog).toBeVisible();
  await expect(title).toHaveValue('Yoga am Morgen');
  await page.waitForTimeout(900); // laufendes Scrollen abwarten
  const place = (await item(page, 2).boundingBox()).y;
  // Fehler beim Speichern stehen im Fenster, nach dem Speichern schliesst es.
  backend.handle('PATCH', '/rest/v1/provider_courses', () => ({status: 400, json: {message: 'Testfehler'}}));
  await t.save();
  await expect(dialog.getByRole('alert').filter({hasText: 'Testfehler'})).toBeInViewport();
  await page.waitForTimeout(400);
  expect(Math.abs((await item(page, 2).boundingBox()).y - place)).toBeLessThan(3);
  await shot(page, 'fenster-fehler');
  backend.handle('PATCH', '/rest/v1/provider_courses', [{id: '11111111-2222-4333-8444-000000000003'}]);
  await t.save(1);
  await expect(dialog).toBeHidden();
  await expect(page.locator('.sponti-gespeichert')).toContainText('Kurs aktualisiert.');
  // Neu erstellen nutzt dasselbe Fenster.
  await page.locator('[data-new-course]').click();
  await expect(dialog.getByRole('heading', {name: 'Neuen Kurs erstellen.'})).toBeVisible();
  await expect(title).toHaveValue('');
  if (test.info().project.name === 'desktop') { await page.mouse.click(5, 300); await expect(dialog).toBeHidden(); }
});

test('Verdienst: Anteil pro Kurs, Zeitraum und Abrechnung', async ({page, backend}) => {
  const booking = (id, n, booked, quantity, paid, fee, late = false) => ({booking_id: id, course_id: 'k' + n, title: ['Yoga am Abend', 'Töpfern: deine eigene Tasse gestalten'][n], starts_at: ['2026-12-10T18:00:00Z', '2026-11-20T18:00:00Z'][n], booked_at: booked, quantity, paid_chf: paid, commission_chf: fee, share_chf: paid - fee, late_cancelled: late});
  await open(page, backend, {rpc: {provider_course_earnings: [
    booking('b1', 0, '2026-12-05T10:00:00Z', 2, 1290, 193.5), booking('b2', 0, '2026-12-06T10:00:00Z', 1, 19.9, 3.98, true), booking('b3', 1, '2026-11-10T10:00:00Z', 1, 65, 9.75)]}});
  await page.locator('[data-board-group="money"]').click();
  const box = page.locator('[data-provider-earnings]');
  const tiles = box.locator('.sponti-stat-tile strong');
  await expect(tiles).toHaveText([/1.167\.67/, /1.374\.90/, /207\.23/]);
  await expect(box.locator('tbody tr')).toHaveCount(2);
  await expect(box.locator('tbody tr').first()).toContainText('1 Platz kurzfristig abgesagt');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(page.locator('.sponti-provider-dashboard'), 'verdienst');
  await box.locator('[data-earn-period]').selectOption('2026-11');
  await expect(tiles.first()).toHaveText('CHF 55.25');
  const [file] = await Promise.all([page.waitForEvent('download'), box.locator('[data-earn-csv]').click()]);
  const lines = (await readFile(await file.path(), 'utf8')).split('\r\n');
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain('"65.00";"9.75";"55.25";"b3"');
  const [print] = await Promise.all([page.waitForEvent('popup'), box.locator('[data-earn-print]').click()]);
  await expect(print.locator('h1')).toHaveText('Abrechnung November 2026');
  await expect(print.locator('body')).toContainText('Studio Blume');
  await expect(print.locator('tfoot')).toContainText('55.25');
});

test('Bewertung beantworten, bearbeiten und entfernen', async ({page, backend}) => {
  const review = {id: 'r1', name: 'Mia', course: 'Yoga', rating: 5, review: 'Sehr schöner Abend.', reply: '', created_at: '2026-12-01T10:00:00Z', starts_at: null, provider_reply: ''};
  await open(page, backend, {rpc: {provider_course_reviews: [review], provider_reply_to_review: {}}});
  await page.locator('[data-board-tab="reviews"]').click();
  const box = page.locator('[data-provider-reviews]');
  await box.getByRole('button', {name: 'Antworten'}).click();
  await box.locator('textarea').fill('Danke, bis bald!');
  await shot(box, 'antwort');
  await box.getByRole('button', {name: 'Antwort veröffentlichen'}).click();
  await expect(box).toContainText('Deine AntwortDanke, bis bald!');
  await expect(page.locator('.sponti-gespeichert')).toContainText('gespeichert');
  await box.getByRole('button', {name: 'Entfernen'}).click();
  await expect(box.getByRole('button', {name: 'Antworten'})).toBeVisible();
  expect(backend.callsTo('/rest/v1/rpc/provider_reply_to_review').map((c) => c.body)).toEqual([{p_review: 'r1', p_reply: 'Danke, bis bald!'}, {p_review: 'r1', p_reply: ''}]);
});

test('Antwort des Kursanbieters ist öffentlich sichtbar', async ({page, backend}) => {
  backend.handle('POST', '/rest/v1/rpc/list_public_providers', []);
  backend.handle('GET', '/rest/v1/course_reviews', [{id: '1', name: 'Anna', course: 'Yoga', review: 'Sehr schöner Kurs.', rating: 4, provider_name: 'Studio Blume', course_id: 'c1', reply: '', provider_reply: 'Danke, Anna!'}]);
  await page.goto('/erfahrungen');
  await expect(page.locator('#story-grid')).toContainText('Antwort von Studio BlumeDanke, Anna!');
});

test('Hilfe für Kursanbieter ist im Konto verlinkt und vollständig', async ({page, backend}) => {
  await open(page, backend);
  const help = page.locator('.sponti-provider-help');
  await expect(help.getByRole('link', {name: 'Hilfe für Kursanbieter'})).toHaveAttribute('href', '/hilfe-kursanbieter');
  await shot(help, 'hilfe-hinweis');
  await page.goto('/hilfe-kursanbieter.html');
  await expect(page.locator('h1')).toHaveText('Hilfe für Kursanbieter');
  for (const link of await page.locator('.help-page a[href^="#"]').all()) await expect(page.locator(await link.getAttribute('href'))).toHaveCount(1);
  await page.getByText('Ich muss einen Kurs absagen.').click();
  await expect(page.getByText('Klick unter «Meine Kurse» beim Termin auf «Termin absagen».')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(page, 'hilfe');
});

test('Freie Plätze: per WhatsApp melden mit vorbereitetem Text, nur bei kommenden Kursen online', async ({page, backend}) => {
  const rows = [course(1, 7), course(2, 14, {active: false}), course(3, -2)];
  const {form} = await open(page, backend, {rows});
  const link = item(page, 0).getByRole('link', {name: /Plätze per WhatsApp melden/});
  await expect(link).toBeVisible();
  await expect(page.locator('.provider-seat-report')).toHaveCount(1);
  const url = new URL(await link.getAttribute('href'));
  expect(url.origin + url.pathname).toBe('https://wa.me/41794561683');
  const text = url.searchParams.get('text');
  for (const part of ['Anbieter: Studio Blume', 'Kurs: Yoga', 'Frei auf Sponti: 5 Plätze', 'Ausserhalb von Sponti vergeben (Anzahl Plätze): ']) expect(text).toContain(part);
  expect(text).not.toContain('Mia');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(page.locator('.provider-courses-card'), 'plaetze-melden');
  await item(page, 0).getByRole('button', {name: 'Bearbeiten'}).click();
  await expect(form.getByText('Behalte am besten einen als Reserve zurück.')).toBeVisible();
  await page.goto('/hilfe-kursanbieter.html#plaetze');
  await expect(page.locator('#plaetze')).toHaveAttribute('open', '');
  await expect(page.locator('#plaetze')).toContainText('«Plätze per WhatsApp melden»');
  await shot(page.locator('#kurse'), 'plaetze-hilfe');
});
