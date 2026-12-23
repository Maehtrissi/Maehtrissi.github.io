import {test, expect} from '@playwright/test';

test('E-Mail-Knopf in der Hilfe: Auswahl am Computer, Mail-App auf dem Handy', async ({page, isMobile}) => {
  await page.goto('/hilfe.html');
  // Verhindert, dass der Browser wirklich ein Mailprogramm öffnet, und merkt sich den Zustand.
  await page.evaluate(() => window.addEventListener('click', (event) => {
    window.mailHandled = event.defaultPrevented;
    event.preventDefault();
  }));
  await page.locator('.help-report a[href^="mailto:"]').click();
  const dialog = page.getByRole('dialog', {name: 'Womit möchtest du schreiben?'});

  if (isMobile) {
    expect(await page.evaluate(() => window.mailHandled)).toBe(false);
    await expect(dialog).toHaveCount(0);
    return;
  }

  await expect(dialog).toBeVisible();
  const gmail = new URL(await dialog.getByRole('link', {name: 'Gmail'}).getAttribute('href'));
  expect(gmail.searchParams.get('to')).toBe('info@sponti-switzerland.ch');
  expect(gmail.searchParams.get('su')).toBe('Problem mit meiner Buchung');
  expect(gmail.searchParams.get('body')).toContain('Was wünschst du dir?');
  await dialog.getByRole('button', {name: 'Schliessen'}).click();
  await expect(dialog).toBeHidden();
});
