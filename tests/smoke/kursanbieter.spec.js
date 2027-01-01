import {test, expect} from './fixtures.js';

test.describe('Seite Für Kursanbieter', () => {
  test('Rechner folgt den AGB-Beispielen', async ({page}) => {
    await page.goto('/kursanbieter.html');
    await page.locator('#ka-seats').fill('1');
    await page.locator('#ka-price').fill('15');
    await expect(page.locator('[data-out="share"]')).toHaveText('CHF 12.00');
    await page.locator('#ka-price').fill('20');
    await expect(page.locator('[data-out="share"]')).toHaveText('CHF 16.00');
  });

  test('Anfrage wird gesendet und bestätigt', async ({page}) => {
    let sent;
    await page.route('**/rest/v1/Kursanbieter*', route => {
      sent = route.request().postDataJSON();
      return route.fulfill({status: 201, body: ''});
    });
    await page.goto('/kursanbieter.html');
    const form = page.locator('#partner-form');
    await form.locator('[name=company]').fill('Smoke-Test Studio');
    await form.locator('[name=contact]').fill('Test Person');
    await form.locator('[name=email]').fill('anbieter-smoke@example.com');
    await form.locator('[name=location]').fill('6300 Zug, Teststrasse 1');
    await form.locator('[name=offer_type]').selectOption('Beides');
    await form.locator('[type=submit]').click();
    await expect(form.locator('[data-partner-success]')).toBeVisible();
    await expect(form.locator('[name=company]')).toBeHidden();
    expect(sent).toMatchObject({company: 'Smoke-Test Studio', offer_type: 'Beides'});
  });

  test('Erklärt, dass ganze Kurse und einzelne Plätze möglich sind', async ({page}) => {
    await page.goto('/kursanbieter.html');
    await expect(page.locator('.ka-hero-copy')).toContainText('Ob ganzer Kurs oder nur ein paar freie Plätze');
    await page.getByText('Kann ich auch ganze Kurse anbieten?').click();
    await expect(page.getByText('wie viele Personen insgesamt mitmachen können')).toBeVisible();
    await page.goto('/hilfe-kursanbieter.html#ganzer-kurs');
    await expect(page.getByText('Trag 8 ein.')).toBeVisible();
  });
});
