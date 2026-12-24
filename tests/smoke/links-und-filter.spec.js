import {readdirSync, readFileSync, existsSync} from 'node:fs';
import {test, expect, makeCourse, futureDate} from './fixtures.js';

const pages = readdirSync('.').filter(f => f.endsWith('.html'));

test('alle internen Links führen auf eine vorhandene Seite und Stelle', () => {
  const html = Object.fromEntries(pages.map(f => [f, readFileSync(f, 'utf8')]));
  const broken = [];
  for (const [file, source] of Object.entries(html)) {
    for (const [, href] of source.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)) {
      if (href === '#' || /^(https?:|mailto:|tel:)/.test(href)) continue;
      const url = new URL(href, 'http://x/' + file);
      const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const target = existsSync(name) ? name : name + '.html';
      const anchor = decodeURIComponent(url.hash.slice(1));
      if (!existsSync(target) || (anchor && !html[target]?.includes(`id="${anchor}"`))) broken.push(`${file}: ${href}`);
    }
  }
  expect(broken).toEqual([]);
});

test('Social-Media-Links zeigen auf das Sponti-Profil, nicht auf die Startseite des Netzwerks', () => {
  const generic = pages.filter(f =>
    /href="https:\/\/(www\.)?(facebook|linkedin|instagram)\.com\/?"/.test(readFileSync(f, 'utf8')));
  expect(generic).toEqual([]);
});

test('Auswahlmenüs auf der Kursseite erlauben mehrere Werte und schliessen sich', async ({page, backend}) => {
  backend.handle('GET', '/rest/v1/courses', [
    makeCourse({id: '11111111-2222-4333-8444-000000000001', title: 'Yogakurs', category: 'yoga-wellness', status: 'published'}),
    makeCourse({id: '11111111-2222-4333-8444-000000000002', title: 'Tanzkurs', category: 'tanz-bewegung', starts_at: futureDate(8), status: 'published'}),
  ]);
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  await page.addInitScript(() => localStorage.setItem('sponti_cookie_notice_v2', 'x'));
  await page.goto('/kurse?filter=yoga-wellness');
  const cards = page.locator('.course-card:visible h2');
  await expect(cards).toHaveText(['Yogakurs']);
  const host = page.locator('label:has(#sponti-quick-category)');
  await expect(host.locator('.sponti-dropdown-value')).toHaveText('Yoga & Meditation');
  await host.locator('.sponti-dropdown-trigger').click();
  await host.getByRole('option', {name: 'Tanz'}).click();
  await expect(cards).toHaveText(['Yogakurs', 'Tanzkurs']);
  await host.getByRole('option', {name: 'Yoga'}).click();
  await expect(cards).toHaveText(['Tanzkurs']);
  await expect(host.locator('.sponti-dropdown-value')).toHaveText('Tanz');
  // «Alle» hebt die Auswahl auf und schliesst das Menü, ohne dass es wieder aufgeht.
  await host.getByRole('option', {name: 'Alle Kategorien'}).click();
  await expect(cards).toHaveCount(2);
  await expect(host.locator('.sponti-dropdown-menu')).toBeHidden();
  // Ein Klick daneben schliesst es ebenfalls.
  await host.locator('.sponti-dropdown-trigger').click();
  await expect(host.locator('.sponti-dropdown-menu')).toBeVisible();
  await page.locator('h1').first().click();
  await expect(host.locator('.sponti-dropdown-menu')).toBeHidden();
});

test('Cookie-Hinweis lässt sich auf der Kursseite schliessen', async ({page, backend}) => {
  backend.handle('GET', '/rest/v1/courses', [makeCourse({status: 'published'})]);
  backend.handle('POST', /^\/rest\/v1\/rpc\//, []);
  await page.goto('/kurs?id=11111111-2222-4333-8444-555555555555');
  await expect(page.locator('.mobile-booking-dock')).toBeAttached();
  await page.locator('.cookie-banner-ok').click();
  await expect(page.locator('.cookie-banner')).toHaveCount(0);
});
