# Smoke-Tests

Schnelle Browser-Tests (Playwright, Chromium, Desktop und Handy), die prüfen, ob die
wichtigsten Abläufe der Website noch funktionieren:

- **Buchung** (`buchung.spec.js`): Demo-Kurs, ungültiger Link, kostenloser Kurs als Gast,
  kostenpflichtiger Kurs bis zur Weiterleitung zu Stripe, ausgebuchter Kurs.
- **Kunden-Registrierung** (`registrierung.spec.js`): Registrierung mit AGB, ohne AGB wird nichts gesendet.
- **Bewertungen** (`bewertungen.spec.js`): Sterne und Kursanbieter im Formular, besuchte Kurse im Kundenkonto bewerten.
- **Hilfe** (`hilfe-mail.spec.js`): E-Mail-Knopf zeigt am Computer eine Auswahl, auf dem Handy die Mail-App.
- **Anbieter-Registrierung** (`anbieter-registrierung.spec.js`): alle Schritte bis „Konto erstellen & Anfrage senden“.

Supabase, Stripe und Cloudflare Turnstile werden im Browser **simuliert** (`fixtures.js`).
Die Tests erzeugen also nie echte Buchungen, Konten, Zahlungen oder E-Mails. Sie prüfen,
dass die Seiten laden, ohne JavaScript-Fehler laufen und die richtigen Daten an Supabase
schicken würden.

## Lokal ausführen

```bash
npm install
npx playwright install chromium   # einmalig
npm run test:smoke
```

Auf GitHub laufen die Tests automatisch bei jedem Push auf `main` und bei jedem Pull Request
(`.github/workflows/smoke-tests.yml`).
