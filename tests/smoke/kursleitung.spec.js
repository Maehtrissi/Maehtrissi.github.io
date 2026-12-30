import {build} from 'esbuild';
import {test, expect, makeCourse} from './fixtures.js';

const ID = '99999999-2222-4333-8444-555555555555';

test.describe('Kursleitung', () => {
  for (const [name, instructor] of [['mit Name', 'Anna <b>Muster</b>'], ['ohne Name', '']]) {
    test('Kursseite ' + name, async ({page, backend}) => {
      const course = makeCourse({instructor});
      backend.handle('GET', '/rest/v1/courses', [course]);
      backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
      await page.goto('/kurs.html?id=' + course.id);
      const facts = page.locator('#detail-overview-facts');
      await expect(facts).toContainText('Region');
      await expect(facts.locator('.detail-overview-item')).toHaveCount(instructor ? 4 : 3);
      if (instructor) await expect(facts.locator('.detail-overview-item').last()).toHaveText('Kursleitung' + instructor);
      expect(backend.callsTo('/rest/v1/courses').some((call) => call.search.includes('instructor'))).toBe(true);
    });
  }

  test('Anbieterkonto: Kursleitung wird geladen und gespeichert', async ({page, backend}) => {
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
    backend.handle('GET', '/rest/v1/provider_courses', [{...makeCourse({category: 'Yoga & Meditation', instructor: 'Anna Muster', for_kids: true, for_two: false}), provider_id: ID, active: false, ends_at: null, image_url: null}]);
    backend.handle('PATCH', '/rest/v1/provider_courses', () => ({status: 200, json: null}));

    await page.goto('/anbieter.html');
    await page.locator('[data-board-group="courses"]').click();
    await page.locator('[data-board-tab="courses"]').click();
    await page.getByRole('button', {name: 'Bearbeiten'}).first().click();
    await page.getByRole('button', {name: /Weiter zu den Kursdetails/}).click();
    const field = page.getByRole('textbox', {name: /Kursleitung/});
    await expect(field).toHaveValue('Anna Muster');
    await expect(page.getByLabel('Für Kinder geeignet')).toBeChecked();
    await expect(page.getByLabel('Passt gut zu zweit')).not.toBeChecked();
    await page.getByLabel('Passt gut zu zweit').check();
    await field.fill(' Anna Muster, Ben Beispiel ');
    await page.getByRole('button', {name: /Weiter zur Veröffentlichung/}).click();
    await expect(page.locator('[data-course-review-list]')).toContainText('KursleitungAnna Muster, Ben Beispiel');
    await expect(page.locator('[data-course-review-list]')).toContainText('Geeignetfür Kinder, zu zweit');
    await page.locator('[data-provider-form="course"] button[type="submit"]').click();
    await expect.poll(() => backend.calls.filter((call) => call.method === 'PATCH').length).toBe(1);
    expect(backend.calls.find((call) => call.method === 'PATCH').body).toMatchObject({instructor: 'Anna Muster, Ben Beispiel', for_two: true});
    expect(backend.calls.find((call) => call.method === 'PATCH').body).not.toHaveProperty('for_kids');
  });
});
