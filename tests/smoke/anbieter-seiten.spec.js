import {readFile} from 'node:fs/promises';
import {test, expect, makeCourse} from './fixtures.js';

const EXAMPLE = '/seiten/atelier-musterton/';

test.describe('Website-Vorlage für Kursanbieter', () => {
  test('Beispielseite zeigt kommende Termine und führt nicht zu einer echten Buchung', async ({page}) => {
    await page.goto(EXAMPLE);
    await expect(page.locator('.termin')).toHaveCount(4);
    await expect(page.locator('[data-naechster]')).toContainText('Deine erste Tasse');
    await expect(page.locator('[data-naechster]')).toContainText('18:30 bis 20:30 Uhr');
    await page.locator('.termin .knopf').first().click();
    await expect(page.locator('[data-beispiel-hinweis]')).toBeVisible();
    await page.getByRole('button', {name: 'Zurück zum Beispiel'}).click();
    await page.getByRole('button', {name: 'Moos'}).click();
    await expect(page.locator('html')).toHaveAttribute('data-farbe', 'moos');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  // Gleiche Seite, aber wie bei einem echten Anbieter mit Kursen aus Supabase.
  async function openAsRealProvider(page) {
    const file = await readFile(new URL('../../seiten/atelier-musterton/index.html', import.meta.url), 'utf8');
    const data = JSON.stringify({beispiel: false, anbieter_id: '99999999-2222-4333-8444-555555555555'});
    const body = file.replace(/(id="seite-daten">)[^<]*/, (_, start) => start + data);
    await page.route('**' + EXAMPLE, route => route.fulfill({contentType: 'text/html; charset=utf-8', body}));
    await page.goto(EXAMPLE);
  }

  test('Echte Seite lädt nur die Kurse des Anbieters und verlinkt zur Buchung', async ({page, backend}) => {
    const course = makeCourse({ends_at: null, seats: 1});
    backend.handle('GET', '/rest/v1/courses', () => ({json: [course]}));
    await openAsRealProvider(page);
    await expect(page.locator('.termin')).toHaveCount(1);
    await expect(page.locator('.termin')).toContainText('Noch 1 Platz frei');
    await expect(page.locator('.termin .knopf')).toHaveAttribute('href', '/kurs.html?id=' + course.id);
    const call = backend.calls.find(entry => entry.path === '/rest/v1/courses');
    expect(call.search).toContain('provider_id=eq.99999999-2222-4333-8444-555555555555');
  });

  test('Ohne Kurse erscheint der Kontakt statt einer leeren Liste', async ({page, backend}) => {
    backend.handle('GET', '/rest/v1/courses', () => ({json: []}));
    await openAsRealProvider(page);
    await expect(page.locator('[data-termine-leer]')).toBeVisible();
    await expect(page.locator('[data-naechster]')).toContainText('Freie Termine');
  });
});
