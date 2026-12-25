# Websites für Kursanbieter

Eine Vorlage für Anbieter ohne eigene Website. Jede Seite liegt unter `sponti-switzerland.ch/seiten/<slug>/`. Das Beispiel ist `/seiten/atelier-musterton/` (erfunden, für Suchmaschinen gesperrt).

## Neue Seite erstellen

1. `daten/atelier-musterton.json` kopieren, umbenennen und ausfüllen.
2. `beispiel` und `beispiel_kurse` entfernen und `anbieter_id` eintragen. Das ist die `user_id` aus `provider_profiles`, dieselbe ID wie in `/anbieterprofil?id=...`. Damit erscheinen die Kurse automatisch, sobald der Anbieter sie bei Sponti einträgt.
3. Bilder unter `bilder/<slug>/` ablegen und als `bilder/<slug>/datei.webp` eintragen. Nur Bilder verwenden, für die der Anbieter die Rechte hat.
4. Im Hauptordner `python3 tools/build_provider_sites.py` ausführen und die erzeugte `index.html` mit einchecken.
5. Soll Google die Seite finden, die Adresse in `sitemap.xml` ergänzen.

## Felder

| Feld | Bedeutung |
| --- | --- |
| `farbe` | `kobalt`, `moos`, `beere` oder `petrol` |
| `titelbild` | grosses Bild oben. Mit `null` stehen dort die Zeichnungen aus dem Angebot |
| `angebote[].bild` | Foto oder SVG aus `motive/`, darf fehlen |
| `ueber_bild` | Porträt, gleich aufgebaut wie `titelbild`, oder `null` |
| `kontakt.karte`, `kontakt.instagram` | ganze Adresse mit `https://`, oder leer |

Aussehen und Verhalten aller Seiten stehen in `vorlage.css` und `vorlage.js`. Nach einer Änderung dort das Skript erneut ausführen, damit Browser die neue Version laden.

Die Fotos im Beispiel stammen von Unsplash (frei verwendbar): [Drehscheibe](https://images.unsplash.com/photo-1493106641515-6b5631de4bb9), [Werkbank](https://images.unsplash.com/photo-1595351298020-038700609878).
