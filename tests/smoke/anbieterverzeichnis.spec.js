import {test, expect, makeCourse, futureDate} from './fixtures.js';

const row = (n, company, extra = {}) => ({provider_id: `99999999-2222-4333-8444-00000000000${n}`, company, category: 'Kreatives',
  location: 'Teststrasse 1', city: 'Baar', website: '', description: '', photos: [], courses: [], ...extra});
const course = makeCourse({title: 'Kranz binden', venue: 'Luzern', starts_at: futureDate(5)});
const rows = [row(3, 'Test Versteckt', {hidden: true, courses: [course]}), row(1, 'Atelier Ohne Kurs'), row(2, 'Studio Mit Kurs', {city: 'Luzern', courses: [{...course, booking_url: '/kurs.html?id=' + course.id}]})];

test.describe('Anbieterverzeichnis', () => {
  test('zeigt Live-Anbieter auch ohne Kurse, solche mit Kursen zuerst', async ({page, backend}) => {
    backend.handle('POST', '/rest/v1/rpc/list_public_course_providers', rows);
    // Die Anbieterkopie enthält auch alte Kurse, die nicht erscheinen dürfen.
    backend.handle('POST', '/rest/v1/rpc/list_public_provider_extras_v2', [{provider_id: rows[1].provider_id, about_text: 'Hallo', courses: [{title: 'Alter Kurs'}]}]);
    await page.goto('/anbieter-entdecken.html');
    const cards = page.locator('.provider-directory-card');
    await expect(cards.locator('h3')).toHaveText(['Studio Mit Kurs', 'Atelier Ohne Kurs']);
    await expect(cards.nth(1)).toContainText('Teststrasse 1, Baar');
    await cards.nth(1).locator('summary').click();
    await expect(cards.nth(1)).toContainText('Momentan sind keine Kurse veröffentlicht.');
    await expect(cards.nth(1)).not.toContainText('Alter Kurs');
    await cards.nth(0).locator('summary').click();
    await expect(cards.nth(0).getByRole('link', {name: 'Zur Buchung'})).toHaveAttribute('href', /\/kurs\.html\?id=/);
  });

  test('Regionsseite findet Anbieter über den Ort', async ({page, backend}) => {
    backend.handle('POST', '/rest/v1/rpc/list_public_course_providers', rows);
    backend.handle('POST', '/rest/v1/rpc/list_public_provider_extras_v2', []);
    backend.handle('POST', '/rest/v1/rpc/list_public_course_taken_seats', []);
    await page.goto('/zug.html');
    await expect(page.locator('.provider-directory-card h3')).toHaveText(['Atelier Ohne Kurs']);
  });
});
