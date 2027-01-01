import {test, expect, makeCourse} from './fixtures.js';

async function chooseGuestAndFillContact(page) {
  await page.locator('#booking-as-guest').click();
  await page.locator('#booking-form [name=first_name]').fill('Test');
  await page.locator('#booking-form [name=last_name]').fill('Person');
  await page.locator('#booking-form [name=email]').fill('smoke@example.com');
  await page.locator('#booking-form [name=phone]').fill('+41 79 123 45 67');
  await page.locator('#booking-form button[type=submit]').click();
  await expect(page.locator('#step-activity')).toHaveClass(/is-current/);
}

test.describe('Buchung', () => {
  test('Demo-Kurs lädt und berechnet den Preis', async ({page, backend}) => {
    // Der Demo-Kurs hat ein festes Datum (14.11.2026). Damit der Test nicht vom
    // heutigen Datum abhängt, läuft die Uhr im Browser auf einen Tag davor.
    await page.clock.setFixedTime(new Date('2026-11-01T10:00:00+01:00'));
    await page.goto('/buchung.html?demo=1');
    await expect(page.locator('#booking-layout')).toBeVisible();
    await expect(page.locator('#checkout-title')).toContainText('Keramik-Workshop');
    await expect(page.locator('#checkout-total')).toContainText('49.00');
    await chooseGuestAndFillContact(page);
    await page.locator('#booking-quantity').selectOption('3');
    await expect(page.locator('#checkout-total')).toContainText('147.00');
    expect(backend.calls.filter(c => c.method !== 'GET'), 'Demo darf nichts schreiben').toEqual([]);
  });

  test('Ungültiger Kurslink zeigt eine Fehlermeldung', async ({page, backend}) => {
    await page.goto('/buchung.html?id=kaputt');
    await expect(page.locator('#booking-status')).toContainText('Ungültiger Kurslink');
    await expect(page.locator('#booking-status a')).toHaveAttribute('href', '/kurse');
  });

  test('Kostenloser Kurs: Gastbuchung wird bestätigt', async ({page, backend}) => {
    const course = makeCourse({price: 0});
    backend.handle('GET', '/rest/v1/courses', [course]);
    backend.handle('POST', '/rest/v1/rpc/book_free_course_with_terms',
      {ok: true, booking_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'});

    await page.goto('/buchung.html?id=' + course.id);
    await expect(page.locator('#checkout-title')).toHaveText(course.title);
    await chooseGuestAndFillContact(page);
    await page.locator('#booking-quantity').selectOption('2');
    await page.locator('#activity-next').click();

    // Ohne AGB-Häkchen darf nichts gebucht werden.
    await page.locator('#free-confirm-button').click();
    await expect(page.locator('#booking-terms-error')).toBeVisible();
    expect(backend.callsTo('/rest/v1/rpc/book_free_course_with_terms')).toHaveLength(0);

    await page.locator('#booking-form [name=accept_terms], #step-payment [name=accept_terms]').first().check();
    await page.locator('#free-confirm-button').click();
    await expect(page.locator('#step-payment')).toContainText('Dein Platz ist verbindlich reserviert.');
    await expect(page.locator('#step-payment')).toContainText('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
    // Das Ticket lässt sich direkt herunterladen, danach wird nicht mehr automatisch weitergeleitet.
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Ticket als PDF herunterladen'}).click();
    expect((await download).suggestedFilename()).toBe('sponti-ticket-smoke-test-yoga-am-abend.pdf');
    await expect(page.locator('#step-payment')).not.toContainText(/weitergeleitet/, {useInnerText: true});

    const [call] = backend.callsTo('/rest/v1/rpc/book_free_course_with_terms');
    expect(call.body).toMatchObject({
      p_course_id: course.id, p_name: 'Test Person', p_email: 'smoke@example.com',
      p_phone: '+41 79 123 45 67', p_quantity: 2, p_accept_terms: true,
    });
  });

  test('Kostenpflichtiger Kurs: Stripe-Checkout wird korrekt angefragt', async ({page, backend}) => {
    const course = makeCourse({price: 25});
    backend.handle('GET', '/rest/v1/courses', [course]);
    backend.handle('POST', '/functions/v1/sponti-public-checkout', {
      checkout_url: 'https://checkout.stripe.com/c/pay/smoke-test',
      booking_id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
      cancel_token: 'ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    });

    await page.goto('/buchung.html?id=' + course.id);
    await expect(page.locator('#checkout-total')).toContainText('25.00');
    await chooseGuestAndFillContact(page);
    await page.locator('#booking-quantity').selectOption('2');
    await expect(page.locator('#checkout-total')).toContainText('50.00');
    await page.locator('#activity-next').click();
    await page.locator('[name=accept_terms]').first().check();
    await expect(page.locator('#paid-checkout-button')).toBeEnabled();

    const stripe = page.waitForRequest(r => r.url().startsWith('https://checkout.stripe.com/'));
    await page.locator('#paid-checkout-button').click();
    await stripe;

    const [call] = backend.callsTo('/functions/v1/sponti-public-checkout');
    expect(call.body).toMatchObject({
      course_id: course.id, quantity: 2, guest_name: 'Test Person', guest_email: 'smoke@example.com',
      accept_terms: true, turnstile_token: 'smoke-test-turnstile-token',
    });
  });

  for (const [name, hours, title, text] of [
    ['mit genauer Frist', 72, 'Kostenlos stornieren bis 24 Stunden', 'stornierst du kostenlos'],
    ['weniger als 24 Stunden vorher', 10, 'Keine kostenlose Stornierung', 'gibt es keine Rückerstattung'],
  ]) {
    test('Stornobedingungen stehen vor der Zahlung: ' + name, async ({page, backend}) => {
      const course = makeCourse({price: 25, starts_at: new Date(Date.now() + hours * 3600e3).toISOString()});
      backend.handle('GET', '/rest/v1/courses', [course]);
      await page.goto('/buchung.html?id=' + course.id);
      await chooseGuestAndFillContact(page);
      await page.locator('#activity-next').click();
      const note = page.locator('#refund-policy-note');
      await expect(note).toBeVisible();
      await expect(note).toContainText(title);
      await expect(note).toContainText(text);
    });
  }
  test('Einwilligungen vor der Zahlung stehen bündig untereinander', async ({page, backend}) => {
    const course = makeCourse({price: 25});
    backend.handle('GET', '/rest/v1/courses', [course]);
    await page.goto('/buchung.html?id=' + course.id);
    await chooseGuestAndFillContact(page);
    await page.locator('#activity-next').click();
    await expect(page.locator('#paid-checkout-button')).toBeVisible();
    const rows = await page.locator('.booking-consents .booking-check').evaluateAll(labels => labels.map(label => {
      const box = label.querySelector('input').getBoundingClientRect();
      const text = label.querySelector('span');
      const range = document.createRange();
      range.selectNodeContents(text);
      const line = range.getClientRects()[0];
      return {box: box.left, text: text.getBoundingClientRect().left, offset: (box.top + box.height / 2) - (line.top + line.height / 2)};
    }));
    expect(rows).toHaveLength(2);
    expect(Math.abs(rows[0].box - rows[1].box)).toBeLessThan(1);
    expect(Math.abs(rows[0].text - rows[1].text)).toBeLessThan(1);
    for (const row of rows) expect(Math.abs(row.offset)).toBeLessThan(1.5);

    // Storno-Hinweis und Zahlungsfeld haben dieselben Aussenkanten.
    const boxes = await page.locator('#refund-policy-note, .booking-pay-box').evaluateAll(els =>
      els.map(el => el.getBoundingClientRect()).map(({left, right}) => ({left, right})));
    expect(boxes).toHaveLength(2);
    await expect(page.locator('.booking-pay-box [name=accept_terms], .booking-pay-box [name=marketing], .booking-pay-box #paid-checkout-button')).toHaveCount(3);
    for (const box of boxes) {
      expect(Math.abs(box.left - boxes[0].left)).toBeLessThan(1);
      expect(Math.abs(box.right - boxes[0].right)).toBeLessThan(1);
    }
  });

  test('Ladebalken erscheint bis Stripe öffnet und verschwindet bei einem Fehler', async ({page, backend}) => {
    const course = makeCourse({price: 25});
    let answer;
    const waiting = new Promise(resolve => { answer = resolve; });
    backend.handle('GET', '/rest/v1/courses', [course]);
    backend.handle('POST', '/functions/v1/sponti-public-checkout', async () => {
      await waiting;
      return {status: 503, json: {error: 'Zahlungsseite konnte nicht erstellt werden.'}};
    });

    await page.goto('/buchung.html?id=' + course.id);
    await chooseGuestAndFillContact(page);
    await page.locator('#activity-next').click();
    await page.locator('[name=accept_terms]').first().check();
    await expect(page.locator('.booking-stripe-loading')).toBeHidden();
    await page.locator('#paid-checkout-button').click();
    await expect(page.locator('.booking-stripe-loading')).toBeVisible();
    await expect(page.getByRole('progressbar')).toBeVisible();

    answer();
    await expect(page.locator('.booking-stripe-loading')).toBeHidden();
    await expect(page.locator('#paid-checkout-error')).toContainText('Zahlungsseite konnte nicht erstellt werden.');
  });

  test('Ausgebuchter Kurs kann nicht gebucht werden', async ({page, backend}) => {
    const course = makeCourse({seats: 0});
    backend.handle('GET', '/rest/v1/courses', [course]);
    await page.goto('/buchung.html?id=' + course.id);
    await expect(page.locator('#prefill-status')).toContainText('ausgebucht');
    await expect(page.locator('#booking-form button').first()).toBeDisabled();
  });
});
