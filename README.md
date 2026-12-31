# Sponti Website

Code der Website [sponti-switzerland.ch](https://sponti-switzerland.ch): ein Marktplatz, auf dem man Kurse in Zug, Zürich, Luzern, Aargau, Schwyz und Solothurn spontan buchen kann. Kursanbieter stellen ihre Kurse ein, Kundinnen und Kunden buchen sie.

Die Mitarbeiter-App (CRM) liegt in einem eigenen Repo: `Maehtrissi/Sponti-Mitarbeiter`.

## Aufbau

Die Website ist statisch: HTML, CSS und JavaScript ohne Framework, alles im Hauptordner. Daten, Login und E-Mails laufen über Supabase.

| Was | Wo |
| --- | --- |
| Seiten | `*.html` im Hauptordner. GitHub Pages liefert `kurs.html` automatisch auch unter `/kurs` aus. |
| Grund-Styles | `styles.css` (wird von allen Seiten geladen) |
| Seiten-Styles | weitere `*.css`. Viele Seiten laden mehrere Dateien nacheinander, spätere überschreiben frühere (z. B. `*-refresh.css`, `*-redesign.css`). Die Reihenfolge im `<head>` ist darum wichtig. |
| Skripte | `*.js`, Kundenkonto und Anbieterkonto siehe unten |
| Weiterleitungen | kleine HTML-Seiten mit Sofort-Weiterleitung (z. B. `warum.html` → `/motivation`, `kurse-zug.html` → `/zug`) |
| Supabase Edge Functions | `supabase/functions/` |
| SQL-Migrationen, Stripe-Notizen, Mail-Vorlagen | `docs/` |
| Websites für Kursanbieter (Vorlage) | `seiten/`, Anleitung in `seiten/README.md` |
| Hilfsskripte | `tools/` |

Neue CSS- oder JS-Versionen werden über den Query-Parameter eingebunden (`styles.css?v=...`), damit Browser nicht die alte Datei aus dem Cache nehmen. Nach einer Änderung also den `?v=` Wert in den betroffenen Seiten erhöhen.

## Kundenkonto und Anbieterkonto

`customer-account.js` und `anbieter-account.js` sind gebündelte Dateien (esbuild), die aus `*.source.js` erzeugt werden können:

```bash
npm install
npm run build:provider   # anbieter-account.source.js -> anbieter-account.js
npm run check            # Syntax-Check der Konto-Skripte
```

**Achtung:** `customer-account.source.js` ist zurzeit älter als das gebaute `customer-account.js` (das gebaute Skript wurde direkt angepasst, z. B. Vor- und Nachname bei der Registrierung). `npm run build:account` würde diese Änderungen überschreiben. Bis die Quelle nachgezogen ist, Änderungen direkt in `customer-account.js` machen und nicht neu bauen.

## Ortsseiten

Die Seiten für Orte und Kategorien (z. B. `/zug`, `/yoga-zug`) werden aus `kurse.html` erzeugt:

```bash
python3 tools/build_location_pages.py
```

## E-Mails (Supabase Edge Functions)

Alle Mails nutzen das gemeinsame Design aus `supabase/functions/_shared/sponti-mail.ts`. Das ist die **einzige Datei, die man bearbeitet**.

Weil die Funktionen über das Supabase-Dashboard deployt werden und dort nicht aus `_shared` importieren können, liegt neben jeder Mail-Funktion eine Kopie (`sponti-mail.ts`). Die Kopien werden erzeugt:

```bash
npm run sync:mail    # Kopien aus _shared neu schreiben
npm run check:mail   # prüfen, ob alle Kopien aktuell sind
```

Danach die geänderten Funktionen in Supabase neu deployen.

| Funktion | Zweck |
| --- | --- |
| `send-welcome-emails` | Willkommen und Newsletter-Bestätigung |
| `send-customer-events` | Mails an Kundinnen und Kunden (Buchung, Warteliste, ...) |
| `send-provider-events` | Mails an Kursanbieter |
| `send-booking-confirmation` | Buchungsbestätigung |
| `send-sponti-marketing-weekly` | wöchentliche Kurstipps |
| `sponti-public-checkout` | öffentlicher Checkout (Stripe) |

## Zahlungen

Zahlungen laufen über Stripe. Zum Stand von Stripe Connect siehe `docs/stripe-produktionsfreigabe.md` und `docs/stripe-connect-auszahlungen.md`.

## Deploy

Änderungen auf `main` gehen direkt live. Bei jedem Pull Request und Push auf `main` laufen automatische Smoke-Tests für Buchung und Registrierung (`npm run test:smoke`, Details in `tests/smoke/README.md`). Sie ersetzen keinen Blick in den Browser bei grösseren Änderungen.
