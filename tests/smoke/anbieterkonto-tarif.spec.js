import {build} from 'esbuild';
import {test, expect} from './fixtures.js';

const ID = '99999999-2222-4333-8444-555555555555';
const base = {crm_status: 'Live', live_at: '2026-06-01T12:00:00Z', free_until: '2026-08-01T12:00:00Z', tariff_accepted_at: '2026-07-25T12:00:00Z', billing_status: 'paid', billing_card_on_file: false, billing_active: true, free_open: false, billing_paused_at: null, billing_cancel_at: null, billing_next_at: '2099-05-10T12:00:00Z'};
const free = {tariff_accepted_at: null, billing_status: null, billing_active: false, billing_next_at: null};
// Name, Daten, Stand im Bereich «Abo», Text dort, Abo-Status in der Übersicht, Hinweis oben (Titel)
const cases = [
  ['aktiv', {}, 'Abgeschlossen', /Nächste Rechnung am 10\. Mai 2099/, 'Aktiv'],
  ['pausiert', {billing_paused_at: '2026-12-01T12:00:00Z', billing_next_at: null}, 'Pausiert', /zurzeit pausiert/, 'Pausiert'],
  ['gekündigt', {billing_cancel_at: '2099-05-10T12:00:00Z', billing_next_at: null}, 'Gekündigt', /endet am 10\. Mai 2099.*bleiben sichtbar und buchbar/, 'Endet am 10. Mai 2099'],
  ['überfällig', {billing_status: 'overdue'}, 'Abgeschlossen', /Eine Rechnung ist noch offen/, 'Rechnung offen'],
  ['beendet', {...free, billing_status: 'cancelled'}, 'Kein Abo', /Dein Abo ist beendet/, 'Kein Abo', 'Dein Konto hat zurzeit kein Abo'],
  ['gratis', {...free, free_until: '2099-08-01T12:00:00Z'}, 'Gratisphase', /endet dann automatisch/, 'Gratisphase bis 1. August 2099'],
  ['gratis ohne Enddatum', {...free, free_open: true, free_until: '2099-08-01T12:00:00Z'}, 'Gratisphase', /schon jetzt abschliessen/, 'Gratisphase'],
  ['gratis endet bald', {...free, free_until: new Date(Date.now() + 9.5 * 864e5).toISOString()}, 'Gratisphase', /endet dann automatisch/, /^Gratisphase bis/, 'Deine Gratisphase endet bald'],
  ['abgelaufen', free, 'Kein Abo', /abgelaufen.*bleiben sichtbar und buchbar/, 'Kein Abo', 'Dein Konto hat zurzeit kein Abo'],
  ['noch nicht live', {...free, crm_status: 'Partner', live_at: null, free_until: null}, 'Noch nicht live', /Mit dem Livegang startet/, 'Startet mit dem Livegang'],
];

for (const [name, row, state, text, status, notice] of cases) {
  test(`Anbieterkonto: Standard-Tarif ${name}`, async ({page, backend}, info) => {
    const bundle = await build({stdin: {contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: process.cwd()}, bundle: true, format: 'esm', platform: 'browser', write: false});
    await page.route('https://esm.sh/**', (route) => route.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: bundle.outputFiles[0].text}));
    const user = {id: ID, aud: 'authenticated', role: 'authenticated', email: 'anbieter@example.com', user_metadata: {}, app_metadata: {}};
    const token = ['{"alg":"HS256"}', JSON.stringify({sub: ID, exp: 4102444800}), 'x'].map((part) => Buffer.from(part).toString('base64url')).join('.');
    await page.addInitScript(([key, session]) => localStorage.setItem(key, session), ['sponti-provider-auth', JSON.stringify({access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user})]);
    backend.handle('POST', /^\/rest\/v1\/rpc\/.*/, []);
    backend.handle('POST', '/rest/v1/rpc/provider_registration_status', {status: 'Live', archived: false});
    backend.handle('POST', '/rest/v1/rpc/provider_get_status_json', {status: row.crm_status || 'Live'});
    backend.handle('POST', '/rest/v1/rpc/sponti_provider_tariff_status', [{...base, ...row}]);
    backend.handle('POST', '/rest/v1/rpc/sponti_provider_accept_tariff', '2026-12-29T12:00:00Z');
    backend.handle('POST', '/functions/v1/sponti-billing', {ok: true, url: 'https://billing.stripe.com/p/session/test'});
    backend.handle('POST', '/functions/v1/sponti-connect-onboarding-live', {onboarding_complete: true, transfers_enabled: true, requirements_due: 0, dashboard_url: 'https://connect.stripe.com/express/test'});
    backend.handle('GET', '/auth/v1/user', user);
    backend.handle('GET', '/rest/v1/provider_profiles', {user_id: ID, company: 'Studio Beispiel', contact_name: 'Test Person', category: 'Yoga & Meditation', location: 'Teststrasse 1', postal_code: '6300', city: 'Zug', phone: ''});

    await page.goto('/anbieter.html');
    const chip = page.locator('[data-abo-status]');
    await expect(chip.locator('[data-abo-label]')).toHaveText(status);
    const banner = page.locator('#sponti-tariff-banner');
    if (notice) await expect(banner.locator('[data-tariff-title]')).toHaveText(notice);
    else await expect(banner).toBeHidden();
    if (process.env.SHOTS) await page.getByRole('button', {name: 'Verstanden'}).click({timeout: 800}).catch(() => {});
    if (process.env.SHOTS) await page.screenshot({fullPage: true, path: `${process.env.SHOTS}/${info.project.name}-${name.replace(/ /g, '-')}.png`});
    await chip.click();
    const card = page.locator('#sponti-tariff-card');
    await expect(card.locator('[data-tariff-state]')).toHaveText(state);
    await expect(card).toContainText(text);
    // Beim Öffnen wird nur der Stand geholt, nie ein Abo angelegt.
    await expect.poll(() => backend.calls.filter((c) => c.path.endsWith('/sponti-billing')).map((c) => c.body.action)).toEqual(row.billing_active === false ? [] : ['status']);
    if (process.env.SHOTS) await page.screenshot({path: `${process.env.SHOTS}/${info.project.name}-${name.replace(/ /g, '-')}-abo.png`});
    // Kundenportal: immer sichtbar. Ohne Abo ein Hinweis statt eines Fehlers, sonst direkt zu Stripe.
    await page.route('https://billing.stripe.com/**', (route) => route.fulfill({contentType: 'text/html', body: 'Kundenportal'}));
    await expect(card.locator('[data-portal]')).toBeVisible();
    await page.locator('[data-board-tab="overview"]').click();
    await page.locator('[data-portal-shortcut]').click();
    if (row.billing_status === null) await expect(card.locator('[data-tariff-card-msg]')).toContainText('Du hast noch kein Abo');
    else await expect(page).toHaveURL('https://billing.stripe.com/p/session/test');
    if (name === 'gratis') {
      // Auszahlungen: eigener Bereich, öffnet das Auszahlungskonto bei Stripe in einem neuen Tab und führt zum Abo.
      await page.context().route('https://connect.stripe.com/**', (route) => route.fulfill({contentType: 'text/html', body: 'Auszahlungskonto'}));
      await page.locator('[data-board-group="money"]').click();
      await page.locator('[data-board-tab="stripe"]').click();
      const payouts = page.locator('[data-stripe-view]');
      await expect(payouts.locator('[data-stripe-state]')).toHaveText('Bereit');
      if (process.env.SHOTS) await page.screenshot({path: `${process.env.SHOTS}/${info.project.name}-auszahlungen.png`});
      const popup = page.waitForEvent('popup');
      await payouts.locator('[data-stripe-dashboard]').click();
      const stripe = await popup;
      await expect(stripe).toHaveURL('https://connect.stripe.com/express/test');
      await stripe.close();
      await payouts.getByRole('button', {name: 'Zu Abo & Rechnungen'}).click();
      await expect(card).toBeVisible();
    }
    if (name === 'gratis' || name === 'abgelaufen') {
      let question = '';
      page.once('dialog', (dialog) => { question = dialog.message(); return dialog.accept(); });
      await (notice ? banner : card).locator('[data-tariff-yes]').click();
      await expect(card.locator('[data-tariff-state]')).toHaveText('Abgeschlossen');
      expect(question).toContain(name === 'gratis' ? 'Die erste Rechnung kommt dann am 1. August 2099.' : 'Die erste Rechnung kommt sofort.');
      await expect.poll(() => backend.calls.filter((c) => c.path.endsWith('/sponti-billing')).map((c) => c.body.action)).toEqual(['start']);
    }
  });
}
