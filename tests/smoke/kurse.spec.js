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
  test('Kalender zeigt die vier nächsten Kurse mit echten Angaben', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(4), course(3, {seats: 8, price: 49.5}), course(2, {seats: 2}), course(1, {seats: 0}), course(5), course(6),
    ]);
    await page.goto('/kurse.html');
    const calendar = page.locator('#sponti-upcoming-events');
    const rows = calendar.locator('.kurse-calendar-event');
    await expect(rows.locator('.kurse-calendar-name')).toHaveText(['Kurs 2', 'Kurs 3', 'Kurs 4', 'Kurs 5']);
    await expect(rows.nth(0)).toContainText('Noch 2 Plätze');
    await expect(rows.nth(1)).toContainText('CHF 49.50');
    await expect(rows.nth(1)).toContainText('8 Plätze frei');
    await expect(rows.nth(0)).toHaveAttribute('href', /^\/kurs\.html\?id=/);
    const days = [2, 3, 4, 5].map((n) => new Intl.DateTimeFormat('en', {timeZone: 'Europe/Zurich', day: 'numeric'}).format(new Date(futureDate(2 + n))));
    await expect(calendar.locator('.kurse-calendar-day.has-course')).toHaveText(days.map((day) => new RegExp('^' + day + '\\D*$')));
  });

  test('Kalender springt zum nächsten Kurs, wenn dieser weit weg liegt', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [course(1, {starts_at: '2027-03-31T17:00:00Z'})]);
    await page.clock.setFixedTime(new Date('2026-12-25T10:00:00+01:00'));
    await page.goto('/kurse.html');
    await expect(page.locator('.kurse-calendar-month')).toHaveText('März – April 2027');
    await expect(page.locator('.kurse-calendar-day.has-course')).toHaveText('31');
  });

  test('ohne freie Kurse: leerer Kalender mit Hinweis', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', []);
    await page.goto('/kurse.html');
    await expect(page.locator('#sponti-upcoming-events')).toContainText('Gerade sind keine Plätze frei');
    await expect(page.locator('#sponti-upcoming-events a')).toHaveCount(0);
    await expect(page.locator('.kurse-calendar-day.is-today')).toHaveCount(1);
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
