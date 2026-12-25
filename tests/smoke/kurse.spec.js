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

test.describe('Kurse entdecken: Die nächsten Kurse', () => {
  test('zeigt die drei nächsten Kurse als Karten mit echten Angaben', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(4, {seats: 5}), course(3, {seats: 8, price: 49.5}), course(2, {seats: 2}), course(1, {seats: 0}), course(5, {seats: 5}),
    ]);
    await page.goto('/kurse.html');
    const cards = page.locator('#sponti-upcoming-events a');
    await expect(cards.locator('.kurse-next-name')).toHaveText(['Kurs 2', 'Kurs 3', 'Kurs 4']);
    await expect(cards.nth(0)).toContainText('Nur noch 2 Plätze');
    await expect(cards.nth(1)).toContainText('CHF 49.50');
    await expect(cards.nth(1)).toContainText('8 Plätze frei');
    await expect(cards.nth(0)).toHaveAttribute('href', /^\/kurs\.html\?id=/);
    await expect(page.locator('#kurse-next-live')).toBeVisible();
  });

  test('ohne freie Kurse: Hinweis und Ideen statt erfundener Termine', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', []);
    await page.goto('/kurse.html');
    await expect(page.locator('#sponti-upcoming-events')).toContainText('Gerade sind keine Plätze frei');
    await expect(page.locator('#sponti-upcoming-events a')).toHaveCount(0);
    await expect(page.locator('#kurse-next-live')).toBeHidden();
  });

  test('Schalter und Preisregler filtern die Kursliste', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [course(1, {price: 20}), course(2, {price: 90})]);
    await page.goto('/kurse.html');
    const list = page.locator('.course-grid > :visible');
    await expect(list).toHaveCount(2);
    await page.locator('#sponti-quick-price').fill('50');
    await expect(list).toHaveCount(1);
    await page.locator('.kurse-filter-today').click();
    await expect(page.getByRole('switch', {name: 'Heute noch freie Plätze'})).toBeChecked();
    await expect(list).toHaveCount(0);
  });
});
