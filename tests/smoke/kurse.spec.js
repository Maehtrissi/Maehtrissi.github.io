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
  test('zeigt die vier nächsten Kurse untereinander, mit echten Angaben', async ({page, backend}) => {
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(4), course(3, {seats: 8, price: 49.5}), course(2, {seats: 2}), course(1, {seats: 0}), course(5), course(6),
    ]);
    await page.goto('/kurse.html');
    const list = page.locator('#sponti-upcoming-events');
    const rows = list.locator('.kurse-next-event');
    await expect(rows.locator('.kurse-next-name')).toHaveText(['Kurs 2', 'Kurs 3', 'Kurs 4', 'Kurs 5']);
    await expect(rows.nth(0)).toContainText('Noch 2 Plätze');
    await expect(rows.nth(1)).toContainText('CHF 49.50');
    await expect(rows.nth(1)).toContainText('8 Plätze frei');
    await expect(rows.nth(0)).toHaveAttribute('href', /^\/kurs\.html\?id=/);
  });

  test('ohne freie Kurse: nur ein Hinweis', async ({page, backend}) => {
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

test('Balken zeigt freie Plätze im Verhältnis zu allen Plätzen', async ({page, backend}) => {
  backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
  // Kurs 1: 2 Plätze, 1 gebucht. Kurs 2: 4 Plätze, keiner gebucht. Kurs 3: 10 Plätze, 7 gebucht.
  backend.handle('POST', '/rest/v1/rpc/list_public_course_taken_seats',
    [{course_id: course(1).id, taken: 1}, {course_id: course(3).id, taken: 7}]);
  backend.handle('GET', '/rest/v1/courses', [course(1, {seats: 1}), course(2, {seats: 4}), course(3, {seats: 3})]);
  await page.goto('/kurse.html');
  const fill = n => page.locator(`[data-course-id="${course(n).id}"] .course-availability-fill`);
  await expect(fill(1)).toHaveAttribute('style', /width: 50%/);
  await expect(fill(2)).toHaveAttribute('style', /width: 100%/);
  await expect(fill(3)).toHaveAttribute('style', /width: 30%/);
  await expect(fill(1)).toBeVisible();
});

test('Balken bleibt weg, wenn die belegten Plätze nicht geladen werden können', async ({page, backend}) => {
  backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
  backend.handle('POST', '/rest/v1/rpc/list_public_course_taken_seats', () => ({status: 500}));
  backend.handle('GET', '/rest/v1/courses', [course(1, {seats: 1})]);
  await page.goto('/kurse.html');
  await expect(page.locator('.course-seats-footer-row strong')).toHaveText('1');
  await expect(page.locator('.course-availability-fill')).toBeHidden();
});
