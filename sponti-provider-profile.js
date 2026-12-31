/*
 * Sponti – Anbieterseite
 * Eine Darstellung für zwei Orte: die öffentliche Seite (/anbieterprofil) und die
 * «Profilvorschau» im Anbieterkonto. Stile: anbieter-oeffentlich.css.
 * Angaben von Anbietern werden nur als Text eingesetzt, nie als HTML.
 */
import {createProviderCalendar, timeRange} from '/sponti-provider-calendar.js?v=20261231';

const API = 'https://ehifskiigrfpxeiruyxr.supabase.co';
const COURSE_IMAGES = API + '/storage/v1/object/public/course-images/';
const VISIBLE_COURSES = 4;
const VISIBLE_REVIEWS = 3;

const photo = (id) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=480&q=75';
const CATEGORY_IMAGES = {
  'yoga-wellness': photo('1544367567-0f2fcb009e0b'),
  'pilates-barre': photo('1518611012118-696072aa579a'),
  'fitness-spinning': photo('1534258936925-c58bed479fcb'),
  'tanz-bewegung': photo('1508700929628-666bc8bd84ea'),
  'kunst-handwerk': photo('1565193566173-7a0ee3dbe261'),
  'kochen-geniessen': photo('1556910103-1c02745aae4d'),
  'fotografie-design': photo('1452587925148-ce544e77e70d'),
  'natur-draussen': photo('1464822759023-fed622ff2c3b')
};
// Im Anbieterkonto stehen Kategorien als Bezeichnung, öffentlich als Schlüssel.
const CATEGORY_KEYS = {
  'Yoga & Meditation': 'yoga-wellness', 'Yoga & Wellness': 'yoga-wellness', 'Pilates & Barre': 'pilates-barre',
  'Fitness & Spinning': 'fitness-spinning', 'Tanz': 'tanz-bewegung', 'Tanz & Bewegung': 'tanz-bewegung',
  'Töpfern & Kreatives': 'kunst-handwerk', 'Kunst & Handwerk': 'kunst-handwerk'
};
const ICONS = {
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
};

const zone = {timeZone: 'Europe/Zurich'};
const formats = {
  month: new Intl.DateTimeFormat('de-CH', {...zone, month: 'short'}),
  day: new Intl.DateTimeFormat('de-CH', {...zone, day: 'numeric'}),
  weekday: new Intl.DateTimeFormat('de-CH', {...zone, weekday: 'short'}),
  full: new Intl.DateTimeFormat('de-CH', {...zone, month: 'long', year: 'numeric'})
};
const noDot = (value) => value.replace(/\.$/, '');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}
function icon(name) {
  const span = el('span', 'pp-icon');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = '<svg viewBox="0 0 24 24">' + ICONS[name] + '</svg>';
  return span;
}
const clean = (value) => (typeof value === 'string' ? value.trim() : '');
const list = (value) => (Array.isArray(value) ? value : []);
const place = (value) => window.SpontiPlaces?.format(value) || value;
const safePath = (value) => typeof value === 'string' && /^[0-9a-f-]{36}\/[\w.-]+$/.test(value);
const galleryUrl = (path) => API + '/storage/v1/object/public/provider-gallery/' + path.split('/').map(encodeURIComponent).join('/');
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function image(src, alt, className) {
  const img = el('img', className);
  img.src = src; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async';
  return img;
}
function external(node, href) {
  node.href = href; node.target = '_blank'; node.rel = 'noopener noreferrer';
  return node;
}

// Adresse in einer Zeile; PLZ und Ort nur ergänzen, wenn sie nicht schon darin stehen.
function fullAddress(p) {
  const street = clean(p.location), city = clean(p.city), zip = clean(p.postal_code);
  const has = (part) => part && street.toLowerCase().includes(part.toLowerCase());
  const town = [has(zip) ? '' : zip, has(city) ? '' : city].filter(Boolean).join(' ');
  return place([street, town].filter(Boolean).join(', '));
}
function priceText(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) return 'Kostenlos';
  return 'CHF ' + (Number.isInteger(price) ? price : price.toFixed(2));
}
function stars(rating) {
  const node = el('span', 'pp-stars', '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', rating + ' von 5 Sternen');
  return node;
}

export function renderProviderProfile(target, p, {preview = false} = {}) {
  // In der Vorschau steht die Seite unter einer bestehenden Überschrift.
  const H1 = preview ? 'h3' : 'h1', H2 = preview ? 'h4' : 'h2';
  const company = clean(p.company) || 'Dein Unternehmen';
  const rated = list(p.reviews).filter((r) => Number(r.rating) >= 1 && Number(r.rating) <= 5);
  const root = el('div', 'pp');
  const tabs = [];

  // Ein Reiter mit seinem Bereich; leere Bereiche werden gar nicht erst angelegt.
  function section(key, title) {
    const tab = el('button', 'pp-tab', title), panel = el('section', 'pp-card');
    tab.type = 'button'; tab.id = 'reiter-' + key;
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', 'bereich-' + key);
    panel.id = 'bereich-' + key; panel.tabIndex = -1;
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', tab.id);
    tabs.push({key, tab, panel});
    return panel;
  }
  function pills(items) {
    const row = el('ul', 'pp-pills');
    items.forEach((item) => row.append(el('li', '', item)));
    return row;
  }
  // Lange Listen kürzen; der Rest erscheint auf Klick.
  function appendLimited(parent, nodes, limit, label) {
    nodes.forEach((node, index) => { node.hidden = index >= limit; parent.append(node); });
    if (nodes.length <= limit) return;
    const more = el('button', 'pp-more', label);
    more.type = 'button';
    more.addEventListener('click', () => {
      nodes.forEach((node) => { node.hidden = false; });
      more.remove();
      const first = nodes[limit].matches('a') ? nodes[limit] : nodes[limit].querySelector('a');
      first?.focus();
    });
    parent.append(more);
  }

  // ---------- Kopf ----------
  const head = el('header', 'pp-head');
  head.append(image(safePath(p.banner_path) ? galleryUrl(p.banner_path) : '/sponti-standard-banner.webp?v=20261123b', '', 'pp-banner'));
  const identity = el('div', 'pp-identity');
  identity.append(safePath(p.logo_path)
    ? image(galleryUrl(p.logo_path), 'Logo von ' + company, 'pp-logo')
    : el('span', 'pp-logo pp-logo-letter', company.slice(0, 1).toLocaleUpperCase('de-CH')));
  const names = el('div', 'pp-names');
  names.append(el(H1, 'pp-name', company));
  const facts = el('p', 'pp-facts');
  facts.append(el('span', '', clean(p.category) || 'Kursanbieter'));
  if (clean(p.city)) facts.append(el('span', '', place(clean(p.city))));
  if (rated.length) {
    const average = rated.reduce((sum, r) => sum + Number(r.rating), 0) / rated.length;
    facts.append(el('span', '', '★ ' + average.toFixed(1) + ' (' + rated.length + (rated.length === 1 ? ' Bewertung)' : ' Bewertungen)')));
  }
  names.append(facts);
  identity.append(names);
  head.append(identity);

  // ---------- Kurse ----------
  const courses = list(p.courses).filter((c) => c && c.title && Number.isFinite(new Date(c.starts_at).getTime()));
  const courseBox = section('kurse', 'Kurse/Workshops');
  function courseCard(c) {
    const start = new Date(c.starts_at), end = c.ends_at ? new Date(c.ends_at) : null, seats = Math.floor(Number(c.seats) || 0);
    const card = el('a', 'pp-course');
    card.href = '/kurs.html?id=' + encodeURIComponent(String(c.id));
    if (preview) { card.target = '_blank'; card.rel = 'noopener'; }
    const own = typeof c.image_url === 'string' && c.image_url.startsWith(COURSE_IMAGES) ? c.image_url : '';
    const src = own || CATEGORY_IMAGES[CATEGORY_KEYS[c.category] || c.category];
    const media = el('span', 'pp-course-media');
    if (src) { const img = image(src, ''); img.addEventListener('error', () => img.remove()); media.append(img); }
    const date = el('span', 'pp-course-date');
    date.append(el('span', '', noDot(formats.weekday.format(start))), el('strong', '', noDot(formats.day.format(start))), el('span', '', noDot(formats.month.format(start))));
    const info = el('span', 'pp-course-info');
    info.append(el(H2, 'pp-course-title', c.title), el('span', 'pp-course-meta', [timeRange(start, end), place(clean(c.venue))].filter(Boolean).join(' · ')));
    const deal = el('span', 'pp-course-deal');
    deal.append(el('strong', '', priceText(c.price)), el('span', '', seats === 1 ? 'Noch 1 Platz' : 'Noch ' + seats + ' Plätze'));
    const cta = el('span', 'pp-course-cta', 'Platz sichern');
    card.append(media, date, info, deal, cta);
    return card;
  }
  if (courses.length) {
    appendLimited(courseBox, courses.map(courseCard), VISIBLE_COURSES, 'Alle ' + courses.length + ' Termine anzeigen');
  } else {
    courseBox.append(el('p', 'pp-text', 'Im Moment sind keine freien Plätze ausgeschrieben.'));
    if (!preview) {
      const all = el('a', 'pp-link', 'Andere Kurse und Workshops entdecken');
      all.href = '/kurse';
      courseBox.append(all);
    }
  }

  // ---------- Kalender (gleiche Termine wie unter «Kurse», immer sichtbar) ----------
  const calendar = createProviderCalendar({futureOnly: true, renderItem: (event) => courseCard(event.course)});
  calendar.update(courses.map((course) => ({course, title: course.title, start: new Date(course.starts_at)})));
  section('kalender', 'Kalender').append(calendar.root);

  // ---------- Abos (Verkauf direkt beim Anbieter, nicht über Sponti) ----------
  const passes = list(p.passes).filter((item) => clean(item?.name) && Number(item.price) > 0);
  if (passes.length) {
    const box = section('abos', 'Abos');
    const mail = clean(p.public_email), tel = clean(p.public_phone).replace(/[^+0-9]/g, ''), web = safeUrl(clean(p.website));
    box.append(el('p', 'pp-text pp-pass-note', 'Abos kaufst du direkt bei ' + company + ', nicht über Sponti.'));
    passes.forEach((item) => {
      const row = el('article', 'pp-pass'), info = el('div', 'pp-pass-info'), deal = el('div', 'pp-pass-deal');
      const name = clean(item.name), entries = Number(item.entries) || 0;
      info.append(el(H2, 'pp-course-title', name));
      const meta = [entries && (entries === 1 ? '1 Eintritt' : entries + ' Eintritte'), clean(item.validity) && 'Gültigkeit: ' + clean(item.validity), item.on_site && 'Vor Ort erhältlich'].filter(Boolean).join(' · ');
      if (meta) info.append(el('p', 'pp-course-meta', meta));
      if (clean(item.description)) info.append(el('p', 'pp-text', clean(item.description)));
      deal.append(el('strong', '', priceText(item.price)));
      const unit = {month: 'pro Monat', year: 'pro Jahr'}[item.billing];
      if (unit) deal.append(el('span', '', unit));
      row.append(info, deal);
      const buy = safeUrl(clean(item.buy_url));
      if (buy || mail || tel || web) {
        const ask = el('a', 'pp-pass-cta', buy ? 'Abo kaufen' : mail ? 'Abo anfragen' : tel ? 'Anrufen' : 'Zur Website');
        ask.setAttribute('aria-label', ask.textContent + ': ' + name + (buy ? ' (Website des Anbieters)' : ''));
        if (buy) external(ask, buy);
        else if (mail) ask.href = 'mailto:' + mail + '?subject=' + encodeURIComponent('Anfrage: ' + name) + '&body=' + encodeURIComponent('Hallo\n\nIch habe euer Profil auf Sponti gesehen und interessiere mich für das Abo «' + name + '». Wie kann ich es kaufen?\n\nFreundliche Grüsse');
        else if (tel) ask.href = 'tel:' + tel;
        else external(ask, web);
        row.append(ask);
      }
      box.append(row);
    });
  }

  // ---------- Über uns ----------
  const about = clean(p.about_text) || clean(p.description);
  const offers = list(p.specialties).map((item) => clean(item?.name)).filter(Boolean).slice(0, 30);
  if (about || offers.length || preview) {
    const box = section('ueber-uns', 'Über uns');
    if (about) box.append(el('p', 'pp-text', about));
    else if (preview) box.append(el('p', 'pp-text pp-hint', 'Hier erscheint deine Beschreibung.'));
    if (offers.length) box.append(pills(offers));
  }

  // ---------- Gut zu wissen ----------
  const audiences = list(p.audiences).map(clean).filter(Boolean), languages = list(p.languages).map(clean).filter(Boolean);
  const details = [
    ['Für wen', audiences.join(', ')],
    ['Kurssprachen', languages.join(', ')],
    ['Mitbringen und Ablauf', clean(p.good_to_know)],
    ['Anreise', clean(p.arrival_info)]
  ].filter(([, value]) => value);
  if (details.length) {
    const box = section('gut-zu-wissen', 'Gut zu wissen'), dl = el('dl', 'pp-details');
    details.forEach(([label, value]) => {
      const row = el('div');
      row.append(el('dt', '', label), el('dd', '', value));
      dl.append(row);
    });
    box.append(dl);
  }

  // ---------- Fotos ----------
  const photos = list(p.photos).filter(safePath).slice(0, 5);
  if (photos.length) {
    const box = section('fotos', 'Fotos'), gallery = el('div', 'pp-gallery');
    photos.forEach((path, index) => {
      const button = el('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Foto ' + (index + 1) + ' vergrössern');
      button.append(image(galleryUrl(path), ''));
      button.addEventListener('click', () => openPhoto(galleryUrl(path), 'Einblick bei ' + company));
      gallery.append(button);
    });
    box.append(gallery);
  }

  // ---------- Bewertungen ----------
  const reviews = list(p.reviews).filter((r) => clean(r?.review));
  if (reviews.length) {
    const box = section('bewertungen', 'Bewertungen');
    appendLimited(box, reviews.map((r) => {
      const item = el('article', 'pp-review');
      if (rated.includes(r)) item.append(stars(Number(r.rating)));
      item.append(el('p', 'pp-text', clean(r.review)));
      const when = new Date(r.created_at);
      item.append(el('p', 'pp-review-meta', [clean(r.name), clean(r.course), Number.isFinite(when.getTime()) ? formats.full.format(when) : ''].filter(Boolean).join(' · ')));
      for (const [author, text] of [[company, clean(r.provider_reply)], ['Sponti', clean(r.reply)]]) {
        if (!text) continue;
        const reply = el('div', 'pp-reply');
        reply.append(el('strong', '', 'Antwort von ' + author), el('p', 'pp-text', text));
        item.append(reply);
      }
      return item;
    }), VISIBLE_REVIEWS, 'Alle ' + reviews.length + ' Bewertungen anzeigen');
  }

  // ---------- Kontakt (immer sichtbar neben den Reitern) ----------
  const side = el('aside', 'pp-card pp-side'), contact = el('ul', 'pp-contact');
  side.setAttribute('aria-label', 'Kontakt');
  function contactRow(name, label, text, href, isExternal) {
    const row = el('li'), value = el('span', 'pp-contact-value');
    value.append(el('span', 'pp-contact-label', label));
    if (href) {
      const a = el('a', '', text);
      if (isExternal) external(a, href); else a.href = href;
      value.append(a);
    } else {
      // Fehlende Angaben bleiben sichtbar leer; interne Kontaktdaten werden nie eingesetzt.
      value.append(el('span', 'pp-contact-empty', 'Nicht angegeben'));
    }
    row.append(icon(name), value);
    contact.append(row);
  }
  const address = fullAddress(p), website = safeUrl(clean(p.website)), email = clean(p.public_email), phone = clean(p.public_phone);
  contactRow('pin', 'Adresse', address, address && 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address), true);
  contactRow('web', 'Website', website && new URL(website).hostname.replace(/^www\./, ''), website, true);
  contactRow('mail', 'E-Mail', email, email && 'mailto:' + email);
  contactRow('phone', 'Telefon', phone, phone && 'tel:' + phone.replace(/[^+0-9]/g, ''));
  side.append(el(H2, 'pp-title', 'Kontakt'), contact);
  const socials = list(p.social_links).map((entry) => ({label: clean(entry?.label) || 'Link', url: safeUrl(entry?.url)})).filter((entry) => entry.url).slice(0, 20);
  if (socials.length) {
    const row = el('div', 'pp-socials');
    socials.forEach((entry) => row.append(external(el('a', '', entry.label), entry.url)));
    side.append(row);
  }

  // ---------- Reiter ----------
  const bar = el('div', 'pp-tabs');
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Bereiche von ' + company);
  function show(key) {
    const active = tabs.find((entry) => entry.key === key) || tabs[0];
    tabs.forEach((entry) => {
      const on = entry === active;
      entry.tab.setAttribute('aria-selected', String(on));
      entry.tab.tabIndex = on ? 0 : -1;
      entry.panel.hidden = !on;
    });
    // Gewählten Reiter merken, damit die Vorschau beim Tippen nicht zurückspringt.
    target.dataset.activeTab = active.key;
    const offset = active.tab.offsetLeft - (bar.clientWidth - active.tab.offsetWidth) / 2;
    bar.scrollLeft = Math.max(0, offset);
    return active;
  }
  function choose(key) {
    const active = show(key);
    if (!preview) history.replaceState(null, '', '#' + active.key);
    return active;
  }
  tabs.forEach(({key, tab}, index) => {
    tab.addEventListener('click', () => choose(key));
    tab.addEventListener('keydown', (event) => {
      const next = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      choose(tabs[(next + tabs.length) % tabs.length].key).tab.focus();
    });
    bar.append(tab);
  });
  // Verlauf am rechten Rand zeigt auf dem Handy, dass weitere Reiter folgen.
  const hint = () => bar.classList.toggle('has-more', bar.scrollWidth - bar.clientWidth - bar.scrollLeft > 4);
  bar.addEventListener('scroll', hint, {passive: true});
  new ResizeObserver(hint).observe(bar);
  const main = el('div', 'pp-main'), layout = el('div', 'pp-layout');
  main.append(bar, ...tabs.map((entry) => entry.panel));
  layout.append(main, side);
  root.append(head, layout);
  target.replaceChildren(root);
  show(target.dataset.activeTab || (preview ? '' : location.hash.slice(1)));
}

function openPhoto(src, alt) {
  const dialog = el('dialog', 'pp-dialog');
  dialog.setAttribute('aria-label', 'Vergrösserte Fotoansicht');
  const close = el('button', 'pp-dialog-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Foto schliessen');
  dialog.append(close, image(src, alt));
  document.body.append(dialog);
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { document.body.style.overflow = previousOverflow; dialog.remove(); }, {once: true});
  dialog.showModal();
  close.focus();
}
