#!/usr/bin/env python3
"""Erzeugt die Websites für Kursanbieter aus seiten/daten/*.json.

Pro Anbieter eine JSON-Datei, daraus entsteht seiten/<slug>/index.html.
Anleitung: seiten/README.md
Aufruf im Repo-Hauptordner:  python3 tools/build_provider_sites.py
"""
import hashlib, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITES = ROOT / "seiten"
BASE = "https://sponti-switzerland.ch"
COLORS = {"kobalt": "Kobalt", "moos": "Moos", "beere": "Beere", "petrol": "Petrol"}
UUID = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", re.I)
e = lambda value: html.escape(str(value), quote=True)


def version(name):
    return hashlib.sha256((SITES / name).read_bytes()).hexdigest()[:10]


def script_json(data):
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


def image_src(path):
    return path if path.startswith("https://") else "/seiten/" + path


def picture(image, css="", eager=False):
    style = f' style="object-position:{e(image["ausschnitt"])}"' if image.get("ausschnitt") else ""
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    cls = f' class="{css}"' if css else ""
    return f'<img{cls} src="{e(image_src(image["datei"]))}" alt="{e(image["text"])}"{style} {load}>'


def offer(item):
    media = ""
    path = item.get("bild")
    if path and path.endswith(".svg"):
        media = f'<div class="angebot-bild">{(SITES / path).read_text(encoding="utf-8").strip()}</div>'
    elif path:
        media = f'<div class="angebot-bild foto">{picture({"datei": path, "text": ""})}</div>'
    return f"""<li>{media}
          <h3>{e(item["name"])}</h3>
          <p class="eckdaten">{e(item["dauer"])}, {e(item["preis"])}</p>
          <p>{e(item["text"])}</p>
        </li>"""


def check(data, file):
    problems = []
    if not re.fullmatch(r"[a-z0-9-]+", data["slug"]) or data["slug"] in {"daten", "motive", "schriften", "bilder"}:
        problems.append("slug darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten")
    if data["farbe"] not in COLORS:
        problems.append("farbe muss eine von " + ", ".join(COLORS) + " sein")
    if not data.get("beispiel") and not UUID.fullmatch(data.get("anbieter_id", "")):
        problems.append("anbieter_id fehlt (ID des Anbieterkontos bei Sponti)")
    if problems:
        sys.exit(f"{file.name}: " + "; ".join(problems))


def build(data):
    example = bool(data.get("beispiel"))
    c = data["kontakt"]
    url = f'{BASE}/seiten/{data["slug"]}/'
    phone = re.sub(r"[^+0-9]", "", c.get("telefon", ""))
    hero = data.get("titelbild")
    if hero:
        hero_html = f'<div class="einstieg-foto">{picture(hero, eager=True)}</div>'
    else:
        drawings = [o["bild"] for o in data["angebote"] if o.get("bild", "").endswith(".svg")]
        hero_html = '<div class="einstieg-foto ohne-foto">' + "".join((SITES / d).read_text(encoding="utf-8").strip() for d in drawings) + "</div>"

    ways = [f'<a href="mailto:{e(c["email"])}">{e(c["email"])}</a>']
    if phone:
        ways.append(f'<a href="tel:{phone}">{e(c["telefon"])}</a>')
    if c.get("karte"):
        ways.append(f'<a href="{e(c["karte"])}" target="_blank" rel="noopener noreferrer">Auf der Karte zeigen</a>')
    if c.get("instagram"):
        ways.append(f'<a href="{e(c["instagram"])}" target="_blank" rel="noopener noreferrer">Instagram</a>')

    banner = dialog = ""
    if example:
        swatches = "".join(
            f'<button type="button" data-farbe="{key}" data-farbe-waehlen="{key}" aria-label="{label}" aria-pressed="{str(key == data["farbe"]).lower()}"><span></span></button>'
            for key, label in COLORS.items())
        banner = f"""<aside class="beispiel" aria-label="Hinweis zur Beispielseite"><div class="breite">
    <p>Das ist eine Beispielseite von <a href="/kursanbieter">Sponti</a>. Atelier, Person und Termine sind erfunden.</p>
    <fieldset class="farbwahl"><legend>Farbe ausprobieren</legend>{swatches}</fieldset>
  </div></aside>
  """
        dialog = """
  <dialog class="hinweis" data-beispiel-hinweis aria-labelledby="hinweis-titel">
    <h2 id="hinweis-titel">Hier geht es zur Buchung</h2>
    <p>Auf einer echten Seite öffnet sich jetzt der Kurs bei Sponti. Dort wird der Platz gebucht und bezahlt.</p>
    <form method="dialog"><button class="knopf">Zurück zum Beispiel</button></form>
  </dialog>"""

    robots = '<meta name="robots" content="noindex,follow">' if example else f'<link rel="canonical" href="{url}">'
    og_image = f'<meta property="og:image" content="{e(image_src(hero["datei"]) if hero["datei"].startswith("https://") else BASE + image_src(hero["datei"]))}">' if hero else ""
    structured = "" if example else '<script type="application/ld+json">' + script_json({
        "@context": "https://schema.org", "@type": "LocalBusiness", "name": data["name"], "url": url,
        "description": data["beschreibung"], "email": c["email"], "telephone": c.get("telefon", ""),
        "address": {"@type": "PostalAddress", "streetAddress": c["strasse"], "postalCode": c["ort"].split(" ")[0],
                    "addressLocality": c["ort"].split(" ", 1)[-1], "addressCountry": "CH"}}) + "</script>"
    page = {"beispiel": example, "anbieter_id": data.get("anbieter_id", "")}
    if example:
        page["beispiel_kurse"] = data["beispiel_kurse"]

    offers = "\n        ".join(offer(o) for o in data["angebote"])
    about = "".join(f"<p>{e(p)}</p>" for p in data["ueber"])
    about_image = picture(data["ueber_bild"], "ueber-foto") if data.get("ueber_bild") else ""
    questions = "".join(f'<dt>{e(q["frage"])}</dt><dd>{e(q["antwort"])}</dd>' for q in data["fragen"])
    hint = f'<p>{e(c["hinweis"])}</p>' if c.get("hinweis") else ""
    title = f'{data["name"]}, {c["ort"].split(" ", 1)[-1]}'

    return f"""<!doctype html>
<!-- Erzeugt aus seiten/daten/{data["slug"]}.json. Nicht von Hand ändern, siehe seiten/README.md -->
<html lang="de-CH" data-farbe="{data["farbe"]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{e(title)}</title>
  <meta name="description" content="{e(data["beschreibung"])}">
  {robots}
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(data["beschreibung"])}">
  <meta property="og:url" content="{url}">
  {og_image}
  <link rel="icon" href="data:,">
  <link rel="preload" href="/seiten/schriften/young-serif.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/seiten/vorlage.css?v={version("vorlage.css")}">
  {structured}
</head>
<body>
  <a class="sprung" href="#kurse">Direkt zu den Terminen</a>
  {banner}<header class="kopf breite">
    <a class="kopf-name" href="#">{e(data["name"])}</a>
    <nav aria-label="Seite"><a href="#kurse">Termine</a><a href="#angebot">Angebot</a><a href="#ueber">Über mich</a><a href="#kontakt">Kontakt</a></nav>
  </header>
  <main>
    <section class="einstieg breite">
      <div class="einstieg-text">
        <h1>{e(data["titel"])}</h1>
        <p>{e(data["einleitung"])}</p>
      </div>
      <div class="einstieg-bild">
        {hero_html}
        <div class="naechster leer" data-naechster>
          <div><strong>Freie Termine</strong><span>Such dir aus, wann es dir passt.</span></div>
          <a class="knopf" href="#kurse">Termine ansehen</a>
        </div>
      </div>
    </section>

    <section class="kurse" id="kurse"><div class="breite">
      <div class="kurse-kopf">
        <h2>Die nächsten Termine</h2>
        <p>Du buchst und bezahlst über Sponti. Die Bestätigung kommt per E-Mail.</p>
      </div>
      <ol data-termine aria-busy="true"></ol>
      <div class="kurse-leer" data-termine-leer hidden>
        <p>Im Moment ist kein Termin offen. Schreib mir, dann sage ich dir, wann es weitergeht.</p>
        <a href="mailto:{e(c["email"])}">{e(c["email"])}</a>
      </div>
      <noscript><p>Die Termine findest du auch direkt auf <a href="/kurse">Sponti</a>.</p></noscript>
    </div></section>

    <section class="angebot breite" id="angebot">
      <h2>{e(data["angebot_titel"])}</h2>
      <ul class="angebot-liste">
        {offers}
      </ul>
    </section>

    <section class="ueber" id="ueber"><div class="breite">
      <div><h2>{e(data["ueber_titel"])}</h2>{about_image}</div>
      <div class="ueber-text">{about}</div>
    </div></section>

    <div class="praktisch breite">
      <section class="fragen"><h2>Gut zu wissen</h2><dl>{questions}</dl></section>
      <section class="kontakt" id="kontakt">
        <h2>So findest du mich</h2>
        <address><p>{e(data["name"])}<br>{e(c["strasse"])}<br>{e(c["ort"])}</p>{hint}</address>
        <ul class="kontakt-wege">{"".join(f"<li>{w}</li>" for w in ways)}</ul>
      </section>
    </div>
  </main>
  <footer class="fuss"><div class="breite">
    <span>{e(data["name"])}</span>
    <span>Website und Buchung über <a href="{BASE}">Sponti</a></span>
    <details>
      <summary>Impressum und Datenschutz</summary>
      <p>Verantwortlich für den Inhalt: {e(c["person"])}, {e(data["name"])}, {e(c["strasse"])}, {e(c["ort"])}, {e(c["email"])}.</p>
      <p>Beim Aufruf verarbeiten GitHub Pages und Cloudflare (Auslieferung und Schutz der Website) sowie Supabase (Kurstermine) technische Daten wie deine IP-Adresse. Cloudflare misst ausserdem, wie oft die Seite aufgerufen wird und wie schnell sie lädt, und kann technisch nötige Cookies setzen. Wenn du einen Kurs buchst, gilt die <a href="/datenschutz">Datenschutzerklärung von Sponti</a>.</p>
    </details>
  </div></footer>{dialog}
  <script type="application/json" id="seite-daten">{script_json(page)}</script>
  <script src="/seiten/vorlage.js?v={version("vorlage.js")}" defer></script>
</body>
</html>
"""


def main():
    for file in sorted((SITES / "daten").glob("*.json")):
        data = json.loads(file.read_text(encoding="utf-8"))
        check(data, file)
        target = SITES / data["slug"] / "index.html"
        target.parent.mkdir(exist_ok=True)
        target.write_text("\n".join(line.rstrip() for line in build(data).splitlines() if line.strip()) + "\n", encoding="utf-8")
        print("geschrieben:", target.relative_to(ROOT))


if __name__ == "__main__":
    main()
