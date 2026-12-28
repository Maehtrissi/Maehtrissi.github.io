import {test, expect} from './fixtures.js';

test('Kontomenü zeigt angemeldeten Kursanbietern „Mein Anbieterkonto“', async ({page}) => {
  await page.goto('/index.html');
  const summary = page.locator('.site-header details.account-selector > summary');
  const link = page.locator('.site-header .account-selector-menu a[href="/anbieter"]');

  await summary.click();
  await expect(link).toHaveText('Als Kursanbieter anmelden');
  await summary.click();

  // Anmeldung ohne Neuladen: das Menü stimmt beim nächsten Öffnen.
  await page.evaluate(() => localStorage.setItem('sponti-provider-auth', JSON.stringify({access_token: 'a', refresh_token: 'r'})));
  await summary.click();
  await expect(link).toHaveText('Mein Anbieterkonto');
  await expect(link).toBeVisible();
  if (process.env.SHOT) await page.screenshot({path: `/tmp/menu-${page.viewportSize().width}.png`});

  // Auch auf einer anderen Seite, und nach dem Abmelden wieder die Anmeldung.
  await page.goto('/kurse.html');
  await expect(link).toHaveText('Mein Anbieterkonto');
  await page.evaluate(() => localStorage.removeItem('sponti-provider-auth'));
  await summary.click();
  await expect(link).toHaveText('Als Kursanbieter anmelden');
});
