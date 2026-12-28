/*
 * Sponti – Anbieterboard, Seite «Übersicht»
 * Füllt die Abschnitte «Deine Kurse» und «Dein Anbieterprofil» mit echten Daten:
 *  - alle anstehenden eigenen Kurse als kompakte Bild-Karten (wie «Beliebte Kurse»
 *    auf der Startseite, nur kleiner) mit gebuchten und freien Plätzen,
 *  - eine kurze Profil-Karte (Logo, Name, Ort, Kategorien, Bewertung) mit Hinweis,
 *    falls im Profil noch etwas fehlt.
 * Supabase-Client: window.SpontiProviderDb (aus anbieter-account.js).
 */
(() => {
  'use strict';
  const root = document.querySelector('.sponti-provider-dashboard');
  const coursesBox = root && root.querySelector('[data-overview-courses]');
  const profileBox = root && root.querySelector('[data-overview-profile]');
  if (!coursesBox || !profileBox) return;

  const SUPABASE_URL = 'https://ehifskiigrfpxeiruyxr.supabase.co';
  const COURSE_IMAGE_PREFIX = SUPABASE_URL + '/storage/v1/object/public/course-images/';
  const photo = (id) => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=480&q=70';
  // Kategorien kommen je nach Tabelle als Schlüssel oder als Bezeichnung.
  const CATEGORIES = [
    {keys: ['yoga-wellness', 'Yoga & Meditation', 'Yoga & Wellness'], label: 'Yoga', image: photo('1544367567-0f2fcb009e0b'), tone: 'yoga'},
    {keys: ['pilates-barre', 'Pilates & Barre'], label: 'Pilates', image: photo('1518611012118-696072aa579a'), tone: 'yoga'},
    {keys: ['fitness-spinning', 'Fitness & Spinning'], label: 'Fitness', image: photo('1534258936925-c58bed479fcb'), tone: 'dance'},
    {keys: ['tanz-bewegung', 'Tanz', 'Tanz & Bewegung'], label: 'Tanz', image: photo('1508700929628-666bc8bd84ea'), tone: 'dance'},
    {keys: ['kunst-handwerk', 'Töpfern & Kreatives', 'Kunst & Handwerk'], label: 'Töpfern', image: photo('1565193566173-7a0ee3dbe261'), tone: 'clay'},
    {keys: ['kochen-geniessen', 'Kochen & Geniessen'], label: 'Kochen', image: photo('1556910103-1c02745aae4d'), tone: 'pasta'},
    {keys: ['fotografie-design', 'Fotografie & Design'], label: 'Fotografie', image: photo('1452587925148-ce544e77e70d'), tone: 'photo'},
    {keys: ['natur-draussen', 'Natur & Draussen'], label: 'Natur', image: photo('1464822759023-fed622ff2c3b'), tone: 'bouquet'}
  ];
  const categoryOf = (value) => CATEGORIES.find((c) => c.keys.includes(String(value || ''))) || {label: 'Kurs', image: '', tone: 'clay'};

  const zone = {timeZone: 'Europe/Zurich'};
  const dateFormat = new Intl.DateTimeFormat('de-CH', {...zone, weekday: 'short', day: 'numeric', month: 'short'});
  const timeFormat = new Intl.DateTimeFormat('de-CH', {...zone, hour: '2-digit', minute: '2-digit'});

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function goTo(tab) {
    const button = root.querySelector('[data-board-tab="' + tab + '"]');
    if (button) button.click();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }
  function places(n) { return n === 1 ? '1 Platz' : n + ' Plätze'; }

  // ---------- Kurse ----------
  function courseCard(course, booked) {
    const category = categoryOf(course.category);
    const start = new Date(course.starts_at);
    const free = Math.max(0, Math.floor(Number(course.seats) || 0));
    const card = el('button', 'sponti-ov-course');
    card.type = 'button';
    card.addEventListener('click', () => goTo('courses'));

    const media = el('div', 'sponti-ov-media sponti-popular-tone-' + category.tone);
    const own = typeof course.image_url === 'string' && course.image_url.startsWith(COURSE_IMAGE_PREFIX) ? course.image_url : '';
    const src = own || category.image;
    if (src) {
      const img = el('img');
      img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.addEventListener('error', () => img.remove());
      media.append(img);
    }
    media.append(el('span', 'sponti-ov-tag', category.label));
    media.append(el('span', 'sponti-ov-state' + (course.active ? ' is-live' : ''), course.active ? 'Online' : 'Nicht online'));

    const body = el('div', 'sponti-ov-body');
    body.append(el('span', 'sponti-ov-when', dateFormat.format(start).replace(/\./g, '') + ' · ' + timeFormat.format(start)));
    body.append(el('strong', 'sponti-ov-title', course.title || 'Kurs'));

    const total = booked + free;
    const seats = el('div', 'sponti-ov-seats');
    const bar = el('span', 'sponti-ov-bar');
    const fill = el('span');
    fill.style.width = (total ? Math.round((booked / total) * 100) : 0) + '%';
    bar.append(fill);
    const label = el('span', 'sponti-ov-seat-text');
    label.append(el('b', '', booked + ' gebucht'), document.createTextNode(' · ' + (free === 0 ? 'ausgebucht' : free + ' frei')));
    seats.append(bar, label);
    body.append(seats);

    card.setAttribute('aria-label', (course.title || 'Kurs') + ', ' + dateFormat.format(start) + ', ' + places(booked) + ' gebucht, ' + places(free) + ' frei. Öffnet «Meine Kurse».');
    card.append(media, body);
    return card;
  }

  function renderCourses(courses, bookedById) {
    const now = Date.now();
    const upcoming = courses
      .filter((c) => c && Number.isFinite(new Date(c.starts_at).getTime()) && new Date(c.starts_at).getTime() > now)
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    coursesBox.classList.remove('sponti-provider-overview-note');
    if (!upcoming.length) {
      const empty = el('div', 'sponti-ov-empty');
      empty.append(el('p', '', courses.length
        ? 'Du hast gerade keine anstehenden Kurse. Lege einen neuen Termin an, damit Kundinnen und Kunden buchen können.'
        : 'Du hast noch keine Kurse. Lege deinen ersten Kurs an, damit er auf Sponti erscheinen kann.'));
      const button = el('button', 'button button-primary sponti-ov-new', courses.length ? 'Neuen Kurs anlegen' : 'Ersten Kurs anlegen');
      button.type = 'button';
      button.addEventListener('click', () => {
        goTo('courses');
        setTimeout(() => root.querySelector('[data-new-course]')?.click(), 50);
      });
      empty.append(button);
      coursesBox.replaceChildren(empty);
      return;
    }
    const grid = el('div', 'sponti-ov-courses');
    upcoming.forEach((c) => grid.append(courseCard(c, bookedById.get(String(c.id)) || 0)));
    coursesBox.replaceChildren(grid);
  }

  // ---------- Profil ----------
  function renderProfile(profile, reviews, logoUrl) {
    profileBox.classList.remove('sponti-provider-overview-note');
    const card = el('div', 'sponti-ov-profile');
    const company = String(profile.company || '').trim() || 'Dein Unternehmen';

    const avatar = el('div', 'sponti-ov-avatar');
    if (logoUrl) {
      const img = el('img'); img.src = logoUrl; img.alt = 'Logo von ' + company;
      img.addEventListener('error', () => { img.remove(); avatar.textContent = company.slice(0, 1).toUpperCase(); });
      avatar.append(img);
    } else {
      avatar.textContent = company.slice(0, 1).toUpperCase();
    }

    const info = el('div', 'sponti-ov-profile-info');
    info.append(el('strong', 'sponti-ov-name', company));
    const place = [profile.postal_code, profile.city].filter(Boolean).join(' ') || '';
    if (place) info.append(el('span', 'sponti-ov-place', place));

    const chips = el('div', 'sponti-ov-chips');
    const kinds = [];
    if (profile.category) kinds.push(String(profile.category));
    (Array.isArray(profile.specialties) ? profile.specialties : []).forEach((s) => {
      const name = String((s && s.name) || '').trim();
      if (name && !kinds.includes(name)) kinds.push(name);
    });
    kinds.slice(0, 4).forEach((k) => chips.append(el('span', '', k)));
    if (kinds.length > 4) chips.append(el('span', 'is-more', '+' + (kinds.length - 4)));
    if (kinds.length) info.append(chips);

    const rated = (reviews || []).filter((r) => r && r.rating);
    const rating = el('span', 'sponti-ov-rating');
    if (rated.length) {
      const avg = rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length;
      rating.append(el('b', '', '★ ' + avg.toFixed(1).replace('.', ',')), document.createTextNode(' · ' + rated.length + (rated.length === 1 ? ' Bewertung' : ' Bewertungen')));
    } else {
      rating.textContent = '☆ Noch keine Bewertungen';
    }
    info.append(rating);

    const missing = [];
    if (!logoUrl) missing.push('Logo');
    if (!String(profile.about_text || '').trim()) missing.push('Beschreibung');
    if (!place) missing.push('Ort');
    if (!kinds.length) missing.push('Kursarten');
    if (!(profile.audiences || []).length) missing.push('Für wen');
    const contact = [['website', 'Website'], ['public_email', 'öffentliche E-Mail'], ['public_phone', 'öffentliche Telefonnummer']];
    contact.forEach(([key, label]) => { if (!String(profile[key] || '').trim()) missing.push(label); });
    if (!(profile.languages || []).length) missing.push('Kurssprachen');
    const hint = el('div', 'sponti-ov-hint' + (missing.length ? '' : ' is-done'));
    if (missing.length) {
      hint.append(el('span', '', 'Noch offen: ' + missing.join(', ')));
      const fix = el('button', '', 'Ergänzen →');
      fix.type = 'button';
      fix.addEventListener('click', () => goTo('profile'));
      hint.append(fix);
    } else {
      hint.append(el('span', '', '✓ Dein Profil ist vollständig'));
    }

    card.append(avatar, info, hint);
    profileBox.replaceChildren(card);
  }

  // ---------- Laden ----------
  let busy = false, again = false, timer = null;
  async function load() {
    const db = window.SpontiProviderDb;
    if (!db) { setTimeout(load, 400); return; }
    if (busy) { again = true; return; }
    busy = true;
    try {
      const {data: auth} = await db.auth.getUser();
      const user = auth && auth.user;
      if (!user) return;
      const [courses, participants, reviews, profile] = await Promise.all([
        db.from('provider_courses').select('*').eq('provider_id', user.id),
        db.rpc('provider_course_participants'),
        db.rpc('provider_course_reviews'),
        db.from('provider_profiles').select('*').eq('user_id', user.id).maybeSingle()
      ]);
      if (!courses.error) {
        const booked = new Map();
        for (const row of (participants.error ? [] : participants.data) || []) {
          const key = String(row.course_id);
          booked.set(key, (booked.get(key) || 0) + (Number(row.quantity) || 0));
        }
        renderCourses(courses.data || [], booked);
      }
      if (!profile.error && profile.data) {
        const p = profile.data;
        const logoUrl = p.logo_path ? db.storage.from('provider-gallery').getPublicUrl(p.logo_path).data.publicUrl : '';
        renderProfile(p, reviews.error ? [] : reviews.data, logoUrl);
      }
    } catch (error) {
      console.warn('Sponti Übersicht konnte nicht geladen werden:', error && error.message);
    } finally {
      busy = false;
      if (again) { again = false; schedule(); }
    }
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(load, 600); }

  // Neu laden, wenn Kurse oder Profil geändert wurden oder man zur Übersicht zurückkehrt.
  const list = root.querySelector('[data-course-list]');
  if (list) new MutationObserver(schedule).observe(list, {childList: true});
  root.querySelector('[data-provider-form="profile"]')?.addEventListener('submit', () => setTimeout(schedule, 1200));
  root.querySelector('[data-board-tab="overview"]')?.addEventListener('click', schedule);
  load();
})();
