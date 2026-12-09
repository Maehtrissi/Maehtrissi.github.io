import {test, expect, makeCourse, futureDate} from './fixtures.js';

test.describe('Startseite: Beliebte Kurse', () => {
  test('zeigt veröffentlichte Kurse mit wenigen Plätzen zuerst', async ({page, backend}) => {
    backend.handle('GET', '/rest/v1/courses', [
      makeCourse({id: '11111111-2222-4333-8444-000000000001', title: 'Yoga mit vielen Plätzen', seats: 9, status: 'published', archived_at: null}),
      makeCourse({id: '11111111-2222-4333-8444-000000000002', title: 'Töpfern fast ausgebucht', category: 'kunst-handwerk',
        seats: 2, price: 85, starts_at: futureDate(3), ends_at: null, status: 'published', archived_at: null}),
    ]);
    await page.goto('/');
    const section = page.locator('#sponti-popular');
    await expect(section).toBeVisible();
    const cards = section.locator('.sponti-popular-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Töpfern fast ausgebucht');
    await expect(cards.first()).toContainText('Noch 2 Plätze');
    await expect(cards.first()).toContainText('CHF 85');
    await expect(cards.first()).toHaveAttribute('href', '/kurs.html?id=11111111-2222-4333-8444-000000000002');
    const call = backend.callsTo('/rest/v1/courses')[0];
    expect(call.search).toContain('status=eq.published');
  });

  test('bleibt ausgeblendet, wenn keine Kurse verfügbar sind', async ({page, backend}) => {
    await page.goto('/');
    await expect.poll(() => backend.callsTo('/rest/v1/courses').length).toBeGreaterThan(0);
    await expect(page.locator('#sponti-popular')).toBeHidden();
  });
});

test('nutzt das eigene Kursbild des Anbieters', async ({page, backend}) => {
  const own = 'https://ehifskiigrfpxeiruyxr.supabase.co/storage/v1/object/public/course-images/u1/bild.jpg';
  backend.handle('GET', '/rest/v1/courses', [makeCourse({image_url: own, status: 'published', archived_at: null})]);
  await page.route(own, route => route.fulfill({path: 'logo.png', contentType: 'image/png'}));
  await page.goto('/');
  await expect(page.locator('#sponti-popular .sponti-popular-media img')).toHaveAttribute('src', own);
});
