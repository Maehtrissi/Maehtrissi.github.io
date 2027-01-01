import {test, expect} from './fixtures.js';

const ID = '99999999-8888-4777-8666-555555555555';
const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', user_metadata: {}, app_metadata: {}, factors: []};
const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800, aal: 'aal1', amr: []}), 'x'].map(part => Buffer.from(part).toString('base64url')).join('.');

for (const [name, url, key, tab, subnav, last] of [
  ['Anbieterkonto', '/anbieter.html', 'sponti-provider-auth', '[data-board-group="profile"]', 'form nav.board-subnav', '[data-profile-tab="internal"]'],
  ['Kundenkonto', '/profil.html', 'sponti-customer-auth', '[data-overview-go="preferences"]', 'nav.customer-board-subnav', '[data-cfilter-tab="times"]'],
]) {
  test(`${name} auf dem Handy: Reiter stehen in einer wischbaren Zeile, der aktive ist ganz sichtbar`, async ({page, backend}) => {
    await page.setViewportSize({width: 375, height: 800});
    await page.addInitScript(([storageKey, session]) => {
      localStorage.setItem(storageKey, session);
      localStorage.setItem('sponti_cookie_notice_v2', 'x');
    }, [key, JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
    backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
    backend.handle('POST', /^\/functions\/v1\/.*/, {});
    backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
    backend.handle('GET', '/auth/v1/user', user);
    backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Test', contact_name: 'Test Person', phone: '', location: 'Zug', category: 'Tanz'});
    await page.goto(url);
    await page.locator(tab).click();
    const bar = page.locator(subnav);
    expect(await bar.evaluate(el => new Set([...el.children].map(b => b.offsetTop)).size)).toBe(1);
    await expect(bar).toHaveClass(/has-more/);
    await bar.evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 200));
    // Klick ohne Playwright-Scrollen: Die Seite selbst muss den Reiter hereinholen.
    await bar.locator(last).evaluate(button => button.click());
    await expect(bar.locator(last)).toBeInViewport({ratio: 1});
    await expect(bar).not.toHaveClass(/has-more/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
