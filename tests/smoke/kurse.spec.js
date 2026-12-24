import {test, expect, makeCourse, futureDate} from './fixtures.js';

const course = (n, extra) => makeCourse({id: '11111111-2222-4333-8444-00000000000' + n, title: 'Kurs ' + n,
  starts_at: futureDate(2 + n), ends_at: null, status: 'published', archived_at: null, ...extra});

test.describe('Kurse entdecken: Mehrfachauswahl', () => {
  test.beforeEach(({backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(1, {region: 'zug', category: 'yoga-wellness'}),
      course(2, {region: 'zuerich', category: 'tanz-bewegung'}),
      course(3, {region: 'luzern', category: 'kunst-handwerk'}),
    ]);
  });

  test('kombiniert mehrere Orte und Wochentage', async ({page}) => {
    await page.goto('/kurse.html');
    const cards = page.locator('.course-grid > :visible');
    await expect(cards).toHaveCount(3);
    const place = page.getByRole('button', {name: 'Standort wählen'});
    await place.click();
    await page.getByRole('option', {name: 'Zug'}).click();
    await expect(cards).toHaveCount(1);
    await page.getByRole('option', {name: 'Zürich'}).click();
    await expect(cards).toHaveCount(2);
    await expect(place).toContainText('Zug, Zürich');
    await page.getByRole('option', {name: 'Alle Orte'}).click();
    await expect(cards).toHaveCount(3);

    // Kurs 1 und 2 liegen an aufeinanderfolgenden Tagen.
    const weekday = (n) => new Intl.DateTimeFormat('de-CH', {timeZone: 'Europe/Zurich', weekday: 'long'}).format(new Date(futureDate(2 + n)));
    await page.getByRole('button', {name: 'Wochentag wählen'}).click();
    await page.getByRole('option', {name: weekday(1)}).click();
    await expect(cards).toHaveCount(1);
    await page.getByRole('option', {name: weekday(2)}).click();
    await expect(cards).toHaveCount(2);
  });

  test('übernimmt mehrere Orte aus der Adresse', async ({page}) => {
    await page.goto('/kurse.html?ort=zug,luzern');
    await expect(page.locator('.course-grid > :visible')).toHaveCount(2);
    await expect(page.getByRole('button', {name: 'Standort wählen'})).toContainText('Zug, Luzern');
  });
});
