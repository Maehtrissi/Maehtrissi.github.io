import {readFileSync} from 'node:fs';
import {test, expect, futureDate} from './fixtures.js';

const LOOKUP = '/rest/v1/rpc/sponti_ticket_lookup';
const TOKEN = 'ab'.repeat(24);
const ticket = (overrides = {}) => ({
  state: 'valid', booking_number: '5d855f95-b65f-4caa-9ab1-8440f1283292', guest_name: 'Anna Müller', quantity: 2, total_chf: 50,
  course_id: '11111111-2222-4333-8444-555555555555', course_title: 'Töpfern für Anfänger', starts_at: futureDate(), ends_at: null,
  venue: 'Zug, Teststrasse 1', meeting_point: 'Eingang links', instructor: '', provider_name: 'Atelier Test', ...overrides,
});

async function expectPdf(page, button) {
  const waiting = page.waitForEvent('download');
  await button.click();
  const download = await waiting;
  const pdf = readFileSync(await download.path(), 'latin1');
  expect(pdf.startsWith('%PDF-')).toBe(true);
  expect(pdf).toContain('5D855F95');
  return {name: download.suggestedFilename(), pdf};
}

test('Ticket-Link aus der Mail zeigt das Ticket und lädt das PDF herunter', async ({page, backend}) => {
  backend.handle('POST', LOOKUP, ticket());
  await page.goto('/ticket.html?t=' + TOKEN);
  await expect(page.locator('#ticket')).toContainText('Töpfern für Anfänger');
  await expect(page.locator('#ticket')).toContainText('2 Plätze');
  await expect(page.locator('#number')).toHaveText('5D855F95');
  expect(backend.callsTo(LOOKUP)[0].body).toEqual({p_token: TOKEN});
  const {name, pdf} = await expectPdf(page, page.locator('#download'));
  expect(name).toBe('sponti-ticket-toepfern-fuer-anfaenger.pdf');
  expect(pdf).toContain('Anna M\\374ller');
});

for (const [state, title] of [['cancelled', 'Ticket nicht mehr gültig'], ['refunded', 'Ticket nicht mehr gültig'], ['course_cancelled', 'Kurs abgesagt'], ['pending', 'Noch nicht bestätigt']]) {
  test(`Kein Ticket bei Status ${state}`, async ({page, backend}) => {
    backend.handle('POST', LOOKUP, ticket({state}));
    await page.goto('/ticket.html?t=' + TOKEN);
    await expect(page.locator('#message-title')).toHaveText(title);
    await expect(page.locator('#download')).toBeHidden();
  });
}

test('Unvollständiger Ticket-Link fragt den Server nicht an', async ({page, backend}) => {
  await page.goto('/ticket.html?t=abc');
  await expect(page.locator('#message-title')).toHaveText('Link ungültig');
  expect(backend.callsTo(LOOKUP)).toHaveLength(0);
});

test('Nach der Zahlung lässt sich das Ticket herunterladen', async ({page, backend}) => {
  const t = ticket();
  backend.handle('POST', '/functions/v1/sponti-checkout-status', {status: 'confirmed', booking_number: t.booking_number, course_title: t.course_title,
    starts_at: t.starts_at, venue: t.venue, quantity: 2, total_chf: 50, email_status: 'sent'});
  backend.handle('POST', LOOKUP, t);
  await page.goto('/buchung-erfolgreich.html?session_id=cs_test_abcdefghijklmnop');
  await expect(page.locator('#heading')).toHaveText('Danke für deine Buchung!');
  await expectPdf(page, page.getByRole('button', {name: 'Ticket als PDF herunterladen'}));
});
