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

  test('Schwyz und Solothurn sind eigene Orte im Filter und auf ihren Seiten', async ({page, backend}) => {
    backend.handle('GET', '/rest/v1/courses', [course(1, {region: 'schwyz'}), course(2, {region: 'solothurn'}), course(3, {region: 'andere'})]);
    await page.goto('/kurse.html');
    const cards = page.locator('.course-grid > :visible');
    await expect(cards).toHaveCount(3);
    await page.getByRole('button', {name: 'Standort wählen'}).click();
    await expect(page.getByRole('option')).toHaveText(['Alle Orte', 'Zug', 'Zürich', 'Luzern', 'Aargau', 'Schwyz', 'Solothurn', 'Weitere Orte']);
    await page.getByRole('option', {name: 'Schwyz'}).click();
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('Kurs 1');
    await page.goto('/kurse-solothurn.html');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText('Kurs 2');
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

  test('«Heute noch freie Plätze» auf der Startseite stellt den Filter auf /kurse ein', async ({page, backend}) => {
    // Feste Uhrzeit, damit «heute» auch bei einem Testlauf am Abend noch buchbare Kurse hat.
    await page.clock.setFixedTime(new Date('2026-12-28T08:00:00Z'));
    await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(1, {starts_at: '2026-12-28T17:00:00Z'}), course(2, {starts_at: '2026-12-29T17:00:00Z'})]);
    await page.goto('/');
    await page.getByRole('link', {name: 'Heute noch freie Plätze'}).click();
    await expect(page).toHaveURL(/\/kurse\?heute=1$/);
    await expect(page.getByRole('switch', {name: 'Heute noch freie Plätze'})).toBeChecked();
    await expect(page.locator('.kurse-filter-today')).toBeInViewport();
    await expect(page.locator('.course-card:visible h2')).toHaveText(['Kurs 1']);
  });

  test('Schnellfilter: Wochenende, Kinder und zu zweit', async ({page, backend}) => {
    await page.clock.setFixedTime(new Date('2026-12-29T08:00:00Z')); // Dienstag
    await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(1, {starts_at: '2027-01-01T17:00:00Z', for_kids: true}),
      course(2, {starts_at: '2027-01-01T23:30:00Z', for_kids: true}), // Samstag 00.30 Uhr in Zürich
      course(3, {starts_at: '2027-01-03T10:00:00Z', for_two: true}),
      course(4, {starts_at: '2027-01-03T11:00:00Z', for_two: true, seats: 1}), // nur ein Platz frei
      course(5, {starts_at: '2027-01-09T10:00:00Z'})]);
    const titles = page.locator('.course-card:visible h2');
    const chip = (name) => page.getByRole('button', {name, exact: true});
    const reset = page.getByRole('button', {name: 'Alle Filter zurücksetzen'});
    await page.goto('/kurse');
    await expect(titles).toHaveCount(5);
    await chip('Dieses Wochenende').click();
    await expect(titles).toHaveText(['Kurs 2', 'Kurs 3', 'Kurs 4']);
    await expect(page.locator('#course-status')).toBeInViewport();
    await chip('Für Kinder').click();
    await expect(titles).toHaveText(['Kurs 2']);
    await reset.click();
    await expect(titles).toHaveCount(5);
    await expect(chip('Für Kinder')).toHaveAttribute('aria-pressed', 'false');
    await chip('Zu zweit').click();
    await expect(titles).toHaveText(['Kurs 3']);
    await chip('Zu zweit').click();
    await expect(titles).toHaveCount(5);

    await page.clock.setFixedTime(new Date('2027-01-03T07:00:00Z')); // Sonntag: nur noch heute
    await page.goto('/kurse?schnell=wochenende');
    await expect(titles).toHaveText(['Kurs 3', 'Kurs 4']);
    await reset.click();
    await expect(page).toHaveURL(/\/kurse$/);
  });

  test('«Alle Filter zurücksetzen» hebt jede Auswahl auf, auch die aus der Adresse', async ({page, backend}) => {
    await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
    backend.handle('POST', /^\/rest\/v1\/rpc\/list_public_/, []);
    backend.handle('GET', '/rest/v1/courses', [
      course(1, {price: 20, region: 'zug', category: 'yoga-wellness'}), course(2, {price: 90, region: 'luzern', category: 'tanz-bewegung'})]);
    const cards = page.locator('.course-card:visible');
    const reset = page.getByRole('button', {name: 'Alle Filter zurücksetzen'});
    await page.goto('/kurse');
    await expect(cards).toHaveCount(2);
    await expect(reset).toBeDisabled();

    await page.goto('/kurse?ort=zug&filter=yoga-wellness&datum=2030-01-01&heute=1');
    await expect(page.locator('#course-status')).toContainText('Keine Kurse für diese Auswahl');
    await page.locator('#sponti-quick-price').fill('10');
    await page.getByRole('button', {name: 'Wochentag wählen'}).click();
    await page.getByRole('option', {name: 'Montag'}).click();
    await page.getByRole('button', {name: 'Uhrzeit wählen'}).click();
    await page.getByRole('option', {name: 'Abend'}).click();
    await page.locator('h1').first().click();
    await reset.click();
    await expect(cards).toHaveCount(2);
    await expect(page.locator('.kurse-filter .sponti-dropdown-value')).toHaveText(['Alle Orte', 'Alle Tage', 'Alle Kategorien', 'Alle Uhrzeiten']);
    await expect(page.getByRole('switch', {name: 'Heute noch freie Plätze'})).not.toBeChecked();
    await expect(page.locator('#sponti-quick-price-value')).toHaveText('Alle Preise');
    await expect(page.locator('#sponti-applied-date')).toBeHidden();
    await expect(page).toHaveURL(/\/kurse$/);
    await expect(reset).toBeDisabled();

    // Frei eingetippter Ort aus der Adresse
    await page.goto('/kurse?ort=nirgendwo');
    await expect(cards).toHaveCount(0);
    await reset.click();
    await expect(cards).toHaveCount(2);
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
