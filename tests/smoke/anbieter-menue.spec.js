import {test, expect} from './fixtures.js';

const ID = '99999999-8888-4777-8666-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', user_metadata: {}, app_metadata: {}, factors: []};
const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800, aal: 'aal1', amr: []}), 'x'].map(part => Buffer.from(part).toString('base64url')).join('.');
const session = JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user});

async function open(page, backend, url) {
  await page.addInitScript(s => {
    localStorage.setItem('sponti-provider-auth', s);
    localStorage.setItem('sponti_cookie_notice_v2', 'x');
  }, session);
  backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
  backend.handle('POST', /^\/functions\/v1\/.*/, {});
  backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
  backend.handle('GET', '/auth/v1/user', user);
  backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Blume', contact_name: 'Test Person', phone: '', location: 'Zug', category: 'Tanz'});
  await page.goto(url);
  await expect(page.locator('.board-nav')).toBeVisible();
}

test('Anbieterkonto: vier Bereiche, jeder Reiter öffnet genau seine Seite', async ({page, backend}, info) => {
  await open(page, backend, '/anbieter.html');
  await expect(page.locator('.board-nav button')).toHaveText(['Übersicht', 'Meine Kurse', 'Finanzen', 'Profil']);
  await expect(page.locator('.board-area-tabs:visible')).toHaveCount(0);
  const shot = async name => { if (process.env.SHOT_MENU) { await page.waitForTimeout(500); await page.screenshot({path: `${process.env.SHOT_MENU}/${name}-${info.project.name}.png`}); } };
  await shot('uebersicht');
  for (const [group, tabs] of [['courses', ['courses', 'statistics', 'reviews']], ['money', ['earnings', 'stripe', 'tariff', 'commission']], ['profile', ['profile', 'preview', 'security']]]) {
    await page.locator(`[data-board-group="${group}"]`).click();
    await expect(page.locator('.board-area-tabs:visible')).toHaveCount(1);
    for (const tab of tabs) {
      if (tab !== tabs[0]) await page.locator(`[data-board-tab="${tab}"]`).click();
      await expect(page.locator(`[data-board-tab="${tab}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.board-nav [aria-pressed="true"]')).toHaveAttribute('data-board-group', group);
      await expect(page.locator('[data-board-view]:not(.board-view-inactive)')).toHaveCount(1);
      await expect(page.locator(`[data-board-view="${tab}"]`)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await shot(tab);
    }
  }
  await page.locator('[data-board-tab="overview"]').click();
  await expect(page.locator('.board-area-tabs:visible')).toHaveCount(0);
  await page.locator('.sponti-overview-shortcuts [data-provider-go="commission"]').click();
  await expect(page.locator('[data-board-group="money"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Link aus E-Mails öffnet weiterhin Abo & Rechnungen', async ({page, backend}) => {
  await open(page, backend, '/anbieter.html?bereich=abo');
  await expect(page.locator('[data-board-view="tariff"]')).toBeVisible();
  await expect(page.locator('[data-board-group="money"]')).toHaveAttribute('aria-pressed', 'true');
});
