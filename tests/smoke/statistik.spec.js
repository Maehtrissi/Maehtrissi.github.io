import {test, expect, makeCourse} from './fixtures.js';

const ID = '99999999-8888-4777-8666-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', user_metadata: {}, app_metadata: {}, factors: []};
const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800, aal: 'aal1', amr: []}), 'x'].map(part => Buffer.from(part).toString('base64url')).join('.');
const session = JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user});
const COUNT = '/rest/v1/rpc/count_course_view';
const day = back => new Date(Date.UTC(2027, 1, 15 - back)).toISOString().slice(0, 10);

async function openStatistics(page, backend, statistics) {
  await page.addInitScript(s => {
    localStorage.setItem('sponti-provider-auth', s);
    localStorage.setItem('sponti_cookie_notice_v2', 'x');
  }, session);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', /^\/functions\/v1\/.*/, {});
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('POST', '/rest/v1/rpc/provider_course_statistics', statistics);
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Test', contact_name: 'Test Person', phone: '', location: 'Zug', category: 'Tanz'});
  await page.goto('/anbieter.html');
  await page.locator('[data-board-group="courses"]').click();
  await page.locator('[data-board-tab="statistics"]').click();
  return page.locator('[data-provider-statistics]');
}

test('Statistik: Aufrufe, Plätze und Umsatz pro Zeitraum, gleiche Kurse zusammengefasst', async ({page, backend}) => {
  const days = Array.from({length: 28}, (_, i) => ({course_id: i % 3 ? 'a' : 'c', day: day(i), views: (i * 7) % 12 + 1, seats: 0, amount: 0}));
  days.push({course_id: 'b', day: day(3), views: 0, seats: 2, amount: 50}, {course_id: 'c', day: day(9), views: 0, seats: 1, amount: 64.5});
  days.push({course_id: 'a', day: day(60), views: 1000, seats: 4, amount: 100});
  const box = await openStatistics(page, backend, {today: day(0), views_since: '2026-12-30', days, courses: [
    {id: 'a', title: 'Yoga am Abend'}, {id: 'b', title: 'Yoga am Abend'}, {id: 'c', title: 'Töpfern: deine eigene Tasse gestalten'}]});
  const tiles = box.locator('.sponti-stat-tile strong');
  const views = days.slice(0, 28).reduce((sum, d) => sum + d.views, 0);
  await expect(tiles).toHaveText([String(views), '3', 'CHF 114.50']);
  await expect(box.locator('.is-views .sponti-stat-column')).toHaveCount(30);
  const row = box.locator('.sponti-stat-table').first().locator('tbody tr').first();
  await expect(row).toContainText('Yoga am Abend2 Termine');
  await expect(row).toContainText('CHF 50');
  await box.locator('.is-seats .sponti-stat-column').nth(26).click();
  await expect(box.locator('.is-seats .sponti-stat-readout')).toContainText('2 Plätze');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.SHOT_STAT) await box.screenshot({path: `${process.env.SHOT_STAT}-${test.info().project.name}.png`});
  await box.getByRole('button', {name: '3 Monate'}).click();
  await expect(box.locator('.is-views .sponti-stat-column')).toHaveCount(13);
  await expect(tiles.nth(1)).toHaveText('7');
  await box.getByRole('button', {name: '12 Monate'}).click();
  await expect(box.locator('.is-views .sponti-stat-column')).toHaveCount(12);
});

test('Statistik ohne Kurse zeigt einen Hinweis', async ({page, backend}) => {
  const box = await openStatistics(page, backend, {today: day(0), views_since: '2026-12-30', days: [], courses: []});
  await expect(box).toContainText('Sobald dein erster Kurs online ist');
});

for (const [name, provider, expected] of [['einmal pro Sitzung', false, 1], ['nicht für angemeldete Kursanbieter', true, 0]]) {
  test(`Kursseite zählt den Aufruf ${name}`, async ({page, backend}) => {
    await page.addInitScript(([s, isProvider]) => {
      Object.defineProperty(navigator, 'webdriver', {get: () => false});
      if (isProvider) localStorage.setItem('sponti-provider-auth', s);
    }, [session, provider]);
    const course = makeCourse();
    backend.handle('GET', '/rest/v1/courses', [course]);
    backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
    backend.handle('POST', COUNT, {});
    for (let i = 0; i < 2; i++) {
      await page.goto('/kurs.html?id=' + course.id);
      await expect(page.locator('#detail-title')).toHaveText(course.title);
    }
    await expect.poll(() => backend.callsTo(COUNT).length).toBe(expected);
    if (expected) expect(backend.callsTo(COUNT)[0].body).toEqual({p_course: course.id});
  });
}
