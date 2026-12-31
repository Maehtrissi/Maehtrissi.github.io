/* Startseite: "Beliebte Kurse" mit Filtern (Ort, Datum, Kategorie) direkt über den Karten.
   Zuerst die im CRM ausgewählten Kurse (featured_rank), danach bald stattfindende,
   veröffentlichte Kurse mit wenigen freien Plätzen. */
(function () {
  'use strict';
  const section = document.getElementById('sponti-popular');
  if (!section) return;
  const list = section.querySelector('[data-popular-list]');
  if (!list) return;

  const SUPABASE_URL = 'https://ehifskiigrfpxeiruyxr.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
  const SALE_LEAD_MS = 2 * 60 * 60 * 1000; // gleiche Buchungsfrist wie auf /kurse
  const SOON_MS = 14 * 24 * 60 * 60 * 1000;
  const MAX_CARDS = 4;
  const COURSE_IMAGE_PREFIX = SUPABASE_URL + '/storage/v1/object/public/course-images/';

  const photo = (id) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=720&q=80';
  const CATEGORIES = {
    'yoga-wellness': {label: 'Yoga', image: photo('1544367567-0f2fcb009e0b'), tone: 'yoga'},
    'pilates-barre': {label: 'Pilates', image: photo('1518611012118-696072aa579a'), tone: 'yoga'},
    'fitness-spinning': {label: 'Fitness', image: photo('1534258936925-c58bed479fcb'), tone: 'dance'},
    'tanz-bewegung': {label: 'Tanz', image: photo('1508700929628-666bc8bd84ea'), tone: 'dance'},
    'kunst-handwerk': {label: 'Töpfern', image: photo('1565193566173-7a0ee3dbe261'), tone: 'clay'},
    'kochen-geniessen': {label: 'Kochen', image: photo('1556910103-1c02745aae4d'), tone: 'pasta'},
    'fotografie-design': {label: 'Fotografie', image: photo('1452587925148-ce544e77e70d'), tone: 'photo'},
    'natur-draussen': {label: 'Natur', image: photo('1464822759023-fed622ff2c3b'), tone: 'bouquet'}
  };
  const FALLBACK_CATEGORY = {label: 'Kurs', image: '', tone: 'clay'};

  const zone = {timeZone: 'Europe/Zurich'};
  const monthFormat = new Intl.DateTimeFormat('de-CH', {...zone, month: 'short'});
  const dayFormat = new Intl.DateTimeFormat('de-CH', {...zone, day: 'numeric'});
  const weekdayFormat = new Intl.DateTimeFormat('de-CH', {...zone, weekday: 'short'});
  const timeFormat = new Intl.DateTimeFormat('de-CH', {...zone, hour: '2-digit', minute: '2-digit'});
  const noDot = (text) => text.replace(/\.$/, '');

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function icon(paths) {
    const span = el('span', 'sponti-popular-icon');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24">' + paths + '</svg>';
    return span;
  }
  function priceText(value) {
    const price = Number(value);
    if (!Number.isFinite(price) || price <= 0) return 'Kostenlos';
    return 'CHF ' + (Number.isInteger(price) ? String(price) : price.toFixed(2));
  }

  // Bald stattfindende Kurse mit wenigen Plätzen zuerst, danach weitere nach Datum.
  function pick(courses) {
    const now = Date.now();
    const bookable = courses.filter((course) => {
      const start = new Date(course.starts_at).getTime();
      return course && course.id && course.title && Number.isFinite(start)
        && start > now + SALE_LEAD_MS && Number(course.seats) > 0
        && course.status === 'published' && !course.archived_at;
    });
    const soon = bookable
      .filter((course) => new Date(course.starts_at).getTime() <= now + SOON_MS)
      .sort((a, b) => Number(a.seats) - Number(b.seats) || new Date(a.starts_at) - new Date(b.starts_at));
    const later = bookable
      .filter((course) => !soon.includes(course))
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    // Im CRM gesetzte Kurse (Platz 1–8) stehen immer vorne, danach die automatische Auswahl.
    const rank = (course) => {
      const value = Number(course.featured_rank);
      return Number.isInteger(value) && value > 0 ? value : null;
    };
    const featured = bookable
      .filter((course) => rank(course) !== null)
      .sort((a, b) => rank(a) - rank(b) || new Date(a.starts_at) - new Date(b.starts_at));
    return featured.concat(soon.concat(later).filter((course) => rank(course) === null));
  }

  function card(course) {
    const category = CATEGORIES[course.category] || FALLBACK_CATEGORY;
    const start = new Date(course.starts_at);
    const end = course.ends_at ? new Date(course.ends_at) : null;
    const seats = Math.floor(Number(course.seats));
    const seatText = seats === 1 ? 'Noch 1 Platz' : 'Noch ' + seats + ' Plätze';
    const url = '/kurs.html?id=' + encodeURIComponent(String(course.id));

    const link = el('a', 'sponti-popular-card');
    link.href = url;

    const media = el('div', 'sponti-popular-media sponti-popular-tone-' + category.tone);
    const ownImage = typeof course.image_url === 'string' && course.image_url.startsWith(COURSE_IMAGE_PREFIX) ? course.image_url : '';
    const imageUrl = ownImage || category.image;
    if (imageUrl) {
      const img = el('img');
      img.src = imageUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => img.remove());
      media.append(img);
    }
    media.append(el('span', 'sponti-popular-tag', category.label), el('span', 'sponti-popular-seats', seatText));

    const body = el('div', 'sponti-popular-body');
    const date = el('div', 'sponti-popular-date');
    date.append(
      el('span', 'sponti-popular-month', noDot(monthFormat.format(start))),
      el('strong', 'sponti-popular-day', dayFormat.format(start).replace(/\.$/, '')),
      el('span', 'sponti-popular-weekday', noDot(weekdayFormat.format(start)))
    );

    const info = el('div', 'sponti-popular-info');
    info.append(el('h3', 'sponti-popular-title', course.title));
    const endValid = end && Number.isFinite(end.getTime()) && end > start;
    const time = el('p', 'sponti-popular-meta', timeFormat.format(start) + (endValid ? ' – ' + timeFormat.format(end) : ' Uhr'));
    time.prepend(icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'));
    info.append(time);
    if (course.venue) {
      const place = window.SpontiPlaces && typeof window.SpontiPlaces.format === 'function' ? window.SpontiPlaces.format(course.venue) : course.venue;
      const venue = el('p', 'sponti-popular-meta', place);
      venue.prepend(icon('<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'));
      info.append(venue);
    }
    const footer = el('div', 'sponti-popular-footer');
    const cta = el('span', 'sponti-popular-cta', 'Platz sichern ');
    cta.append(el('span', '', '→'));
    cta.lastChild.setAttribute('aria-hidden', 'true');
    footer.append(el('strong', 'sponti-popular-price', priceText(course.price)), cta);
    info.append(footer);

    body.append(date, info);
    link.append(media, body);
    return link;
  }

  async function load() {
    const query = new URLSearchParams({
      select: '*', // '*' statt fester Spaltenliste, damit image_url optional bleibt
      status: 'eq.published',
      provider_hidden: 'is.false', // im CRM versteckte Anbieter
      archived_at: 'is.null',
      seats: 'gt.0',
      starts_at: 'gt.' + new Date(Date.now() + SALE_LEAD_MS).toISOString(),
      order: 'starts_at.asc',
      limit: '60'
    });
    try {
      const response = await fetch(SUPABASE_URL + '/rest/v1/courses?' + query, {
        headers: {apikey: PUBLIC_KEY},
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      allCourses = pick(Array.isArray(data) ? data : []);
    } catch {
      allCourses = [];
    }
    /* Abschnitt und Filter bleiben immer sichtbar; ohne Kurse erscheint eine Meldung. */
    render();
  }
  // ---------- Filter ----------
  let allCourses = [];
  const ortSelect = section.querySelector('[data-popular-ort]');
  const dateInput = section.querySelector('[data-popular-datum]');
  const chips = [...section.querySelectorAll('[data-popular-cat]')];
  const empty = section.querySelector('[data-popular-empty]');
  const allLink = section.querySelector('[data-popular-all]');
  const emptyTitle = section.querySelector('[data-popular-empty-title]');
  const emptyText = section.querySelector('[data-popular-empty-text]');
  const emptyWhatsapp = section.querySelector('[data-popular-empty-whatsapp]');
  const reset = section.querySelector('[data-popular-reset]');
  const dayKey = new Intl.DateTimeFormat('en-CA', {...zone, year: 'numeric', month: '2-digit', day: '2-digit'});
  let category = '';

  function render() {
    // Mehrere Orte (select multiple) und mehrere Daten (mit Komma getrennt) sind möglich.
    const orte = ortSelect ? [...ortSelect.selectedOptions].map((option) => option.value).filter(Boolean) : [];
    const daten = dateInput ? dateInput.value.split(',').filter(Boolean) : [];
    const shown = allCourses.filter((course) =>
      (!orte.length || orte.includes(course.region)) &&
      (!category || course.category === category) &&
      (!daten.length || daten.includes(dayKey.format(new Date(course.starts_at))))
    ).slice(0, MAX_CARDS);
    list.replaceChildren(...shown.map(card));
    list.setAttribute('aria-busy', 'false');
    list.hidden = shown.length === 0;
    if (empty) {
      empty.hidden = shown.length > 0;
      const none = allCourses.length === 0;
      const filtered = Boolean(orte.length || daten.length || category);
      if (emptyTitle) emptyTitle.textContent = none
        ? 'Gerade sind keine Kurse oder Workshops aufgeschaltet.'
        : 'Für diese Auswahl gibt es gerade keine freien Plätze.';
      if (emptyText) emptyText.textContent = none
        ? 'Schau bald wieder vorbei. Neue freie Plätze erfährst du am schnellsten in unserer WhatsApp Community.'
        : 'Probier einen anderen Ort, ein anderes Datum oder eine andere Kategorie.';
      if (emptyWhatsapp) emptyWhatsapp.hidden = !none;
      if (reset) reset.hidden = none || !filtered;
    }
    if (allLink) {
      const params = new URLSearchParams();
      if (orte.length) params.set('ort', orte.join(','));
      if (daten.length) params.set('datum', daten.join(','));
      if (category) params.set('filter', category);
      allLink.href = '/kurse' + (params.toString() ? '?' + params : '');
    }
  }
  function setCategory(value) {
    category = value;
    chips.forEach((chip) => chip.setAttribute('aria-checked', String(chip.dataset.popularCat === value)));
    render();
  }
  chips.forEach((chip) => chip.addEventListener('click', () => setCategory(chip.dataset.popularCat || '')));
  if (ortSelect) ortSelect.addEventListener('change', render);
  if (dateInput) dateInput.addEventListener('change', render);
  if (reset) reset.addEventListener('click', () => {
    for (const field of [ortSelect, dateInput]) {
      if (!field) continue;
      field.value = '';
      field.dispatchEvent(new Event('change')); // aktualisiert auch die Anzeige im Dropdown
    }
    setCategory('');
  });

  load();
})();
