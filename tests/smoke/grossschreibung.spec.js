import {test, expect} from './fixtures.js';

// Textfelder beginnen automatisch mit einem Grossbuchstaben (sponti-grossschreibung.js).
test('Eingaben beginnen gross, Ausnahmen bleiben wie getippt', async ({page}) => {
  await page.goto('/kursanbieter.html');
  const form = page.locator('form:has([name=company])').first();
  const company = form.locator('[name=company]');
  await company.pressSequentially('yoga am see');
  await expect(company).toHaveValue('Yoga am see');

  // Bewusst wieder klein: am Anfang korrigieren …
  await company.press('Home');
  await company.press('Delete');
  await company.pressSequentially('y');
  await expect(company).toHaveValue('yoga am see');
  // … oder gleich nach dem ersten Buchstaben löschen.
  await company.fill('');
  await company.pressSequentially('y');
  await expect(company).toHaveValue('Y');
  await company.press('Backspace');
  await company.pressSequentially('yogi');
  await expect(company).toHaveValue('yogi');

  const message = form.locator('[name=message]');
  await message.pressSequentially('über uns. yoga');
  await expect(message).toHaveValue('Über uns. yoga');
  const contact = form.locator('[name=contact]');
  await contact.click();
  await page.keyboard.insertText('iPhone Kurs');
  await expect(contact).toHaveValue('iPhone Kurs');

  const email = form.locator('[name=email]');
  await email.pressSequentially('luca@beispiel.ch');
  await expect(email).toHaveValue('luca@beispiel.ch');
});

test('Handy-Tastatur mit Wortvorschlag', async ({page}) => {
  await page.goto('/kursanbieter.html');
  const company = page.locator('form [name=company]').first();
  await company.click();
  const cdp = await page.context().newCDPSession(page);
  for (const text of ['y', 'yo', 'yoga']) await cdp.send('Input.imeSetComposition', {text, selectionStart: text.length, selectionEnd: text.length});
  await cdp.send('Input.insertText', {text: 'yoga'});
  await page.keyboard.insertText(' am see');
  await expect(company).toHaveValue('Yoga am see');
});

test('Sichtbares Passwort bleibt unverändert', async ({page}) => {
  await page.goto('/profil.html');
  const wrap = page.locator('.sponti-password:visible').first();
  await wrap.getByRole('button').click();
  const field = wrap.locator('input');
  await expect(field).toHaveAttribute('type', 'text');
  await field.pressSequentially('geheim');
  await expect(field).toHaveValue('geheim');
});
