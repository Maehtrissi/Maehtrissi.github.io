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

  test('bleibt mit Filtern sichtbar und zeigt eine Meldung, wenn keine Kurse verfügbar sind', async ({page, backend}) => {
    await page.goto('/');
    await expect.poll(() => backend.callsTo('/rest/v1/courses').length).toBeGreaterThan(0);
    const section = page.locator('#sponti-popular');
    await expect(section).toBeVisible();
    await expect(section.locator('.sponti-popular-filters')).toBeVisible();
    await expect(section.locator('[data-popular-empty]')).toContainText('Gerade sind keine Kurse aufgeschaltet');
    await expect(section.locator('[data-popular-empty-whatsapp]')).toBeVisible();
    await expect(section.locator('.sponti-popular-card')).toHaveCount(0);
  });

  test('zeigt eine Meldung mit Zurücksetzen, wenn ein Filter nichts findet', async ({page, backend}) => {
    backend.handle('GET', '/rest/v1/courses', [makeCourse({status: 'published', archived_at: null})]);
    await page.goto('/');
    const section = page.locator('#sponti-popular');
    await expect(section.locator('.sponti-popular-card')).toHaveCount(1);
    await section.locator('[data-popular-cat="kunst-handwerk"]').click();
    const empty = section.locator('[data-popular-empty]');
    await expect(empty).toContainText('Für diese Auswahl gibt es gerade keine freien Plätze');
    await expect(section.locator('[data-popular-empty-whatsapp]')).toBeHidden();
    await section.locator('[data-popular-reset]').click();
    await expect(section.locator('.sponti-popular-card')).toHaveCount(1);
    await expect(empty).toBeHidden();
  });

  test('erlaubt mehrere Daten im Kalender', async ({page, backend}) => {
    const first = futureDate(3), second = futureDate(4);
    backend.handle('GET', '/rest/v1/courses', [first, second, futureDate(5)].map((starts_at, index) =>
      makeCourse({id: '11111111-2222-4333-8444-00000000000' + index, title: 'Kurs ' + index, starts_at, ends_at: null, status: 'published', archived_at: null})));
    await page.goto('/');
    const section = page.locator('#sponti-popular');
    const cards = section.locator('.sponti-popular-card');
    await expect(cards).toHaveCount(3);
    const format = new Intl.DateTimeFormat('de-CH', {timeZone: 'Europe/Zurich', day: 'numeric', month: 'long', year: 'numeric'});
    for (const [date, count] of [[first, 1], [second, 2]]) {
      // Mit Komma davor, sonst passt «1. Januar» auch auf den 11., 21. und 31.
      const day = section.getByRole('button', {name: ', ' + format.format(new Date(date))});
      await section.getByRole('button', {name: 'Datum wählen'}).click();
      if (!await day.count()) await section.getByRole('button', {name: 'Nächster Monat'}).click();
      await day.click();
      await expect(cards).toHaveCount(count);
      await page.keyboard.press('Escape');
    }
  });

  test('filtert über die Dropdowns für Ort und Datum', async ({page, backend}) => {
    backend.handle('GET', '/rest/v1/courses', [
      makeCourse({id: '11111111-2222-4333-8444-000000000001', title: 'Kurs in Zug', region: 'zug', starts_at: futureDate(3), ends_at: null, status: 'published', archived_at: null}),
      makeCourse({id: '11111111-2222-4333-8444-000000000002', title: 'Kurs in Luzern', region: 'luzern', starts_at: futureDate(3), ends_at: null, status: 'published', archived_at: null}),
    ]);
    await page.goto('/');
    const section = page.locator('#sponti-popular');
    const cards = section.locator('.sponti-popular-card');
    await expect(cards).toHaveCount(2);

    await section.getByRole('button', {name: 'Ort wählen'}).click();
    await section.getByRole('option', {name: 'Luzern'}).click();
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('Kurs in Luzern');
    await section.getByRole('option', {name: 'Zug'}).click();
    await expect(cards).toHaveCount(2);
    await expect(section.locator('[data-popular-all]')).toHaveAttribute('href', '/kurse?ort=zug%2Cluzern');

    await section.getByRole('button', {name: 'Datum wählen'}).click();
    await section.getByRole('button', {name: 'Heute', exact: true}).click();
    await expect(cards).toHaveCount(0);

    await section.locator('[data-popular-reset]').click();
    await expect(cards).toHaveCount(2);
    await expect(section.getByRole('button', {name: 'Ort wählen: Alle Orte'})).toBeVisible();
    await expect(section.getByRole('button', {name: 'Datum wählen: Alle Daten'})).toBeVisible();
  });
});

test('nutzt das eigene Kursbild des Anbieters', async ({page, backend}) => {
  const own = 'https://ehifskiigrfpxeiruyxr.supabase.co/storage/v1/object/public/course-images/u1/bild.jpg';
  backend.handle('GET', '/rest/v1/courses', [makeCourse({image_url: own, status: 'published', archived_at: null})]);
  await page.route(own, route => route.fulfill({path: 'logo.png', contentType: 'image/png'}));
  await page.goto('/');
  await expect(page.locator('#sponti-popular .sponti-popular-media img')).toHaveAttribute('src', own);
});
