/* Startseite: Landkarte mit allen Kursen, die gerade freie Plätze haben.
   - Kurse: Supabase-Tabelle courses (Adresse im Feld venue).
   - Adresse -> Koordinaten: kostenloser Adressdienst des Bundes (api3.geo.admin.ch),
     Ergebnis wird im Browser zwischengespeichert.
   - Karte: MapLibre (liegt in /vendor) mit der hellen Basiskarte von swisstopo.
   Die Kartenbibliothek wird erst geladen, wenn der Abschnitt in die Nähe des Bildschirms kommt. */
(() => {
  'use strict';
  const root = document.querySelector('[data-course-map]');
  if (!root) return;
  const SALE_LEAD_MS = 2 * 60 * 60 * 1000;
  const SUPABASE = 'https://ehifskiigrfpxeiruyxr.supabase.co/rest/v1/courses';
  const KEY = 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
  const GEO = 'https://api3.geo.admin.ch/rest/services/api/SearchServer';
  const STYLE = 'https://vectortiles.geo.admin.ch/styles/ch.swisstopo.lightbasemap.vt/style.json';
  const LIB = '/vendor/maplibre-gl-5.24.1/maplibre-gl.js';
  const CACHE_KEY = 'sponti-geo-v2';
  const REGIONS = {
    zug: {label: 'Zug', center: [8.50, 47.18], zoom: 11.6},
    zuerich: {label: 'Zürich', center: [8.54, 47.377], zoom: 11.8},
    luzern: {label: 'Luzern', center: [8.31, 47.05], zoom: 11.8},
    aargau: {label: 'Aargau', center: [8.10, 47.40], zoom: 9.8},
    schwyz: {label: 'Schwyz', center: [8.72, 47.08], zoom: 10.2},
    solothurn: {label: 'Solothurn', center: [7.66, 47.28], zoom: 10},
    alle: {label: 'Alle Orte', center: [8.20, 47.25], zoom: 8.2}
  };
  const canvas = root.querySelector('[data-course-map-canvas]');
  const status = root.querySelector('[data-course-map-status]');
  const listLink = root.querySelector('[data-course-map-list]');
  const buttons = [...root.querySelectorAll('[data-map-region]')];
  let map = null;
  let current = 'zug';

  const text = (tag, cls, value) => { const el = document.createElement(tag); if (cls) el.className = cls; if (value != null) el.textContent = value; return el; };
  const dateFmt = new Intl.DateTimeFormat('de-CH', {weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich'});
  const chf = (n) => 'CHF ' + Number(n).toLocaleString('de-CH', {minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2});

  const cache = (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch { return {}; } })();
  const saveCache = () => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* ohne Speicher weiter */ } };

  async function lookup(query) {
    const params = new URLSearchParams({searchText: query, type: 'locations', sr: '4326', limit: '1'});
    const response = await fetch(GEO + '?' + params, {signal: AbortSignal.timeout(8000)});
    if (!response.ok) return null;
    const data = await response.json();
    const attrs = data && data.results && data.results[0] && data.results[0].attrs;
    return attrs && Number.isFinite(attrs.lat) && Number.isFinite(attrs.lon) ? [attrs.lon, attrs.lat] : null;
  }
  // "Studio Muster, Bahnhofstrasse 1, 6300 Zug": erst die ganze Angabe, dann ohne Studioname usw.
  async function geocode(venue) {
    const key = venue.trim().toLocaleLowerCase('de-CH');
    if (!key) return null;
    if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
    const parts = venue.split(',').map((p) => p.trim()).filter(Boolean);
    let point = null;
    for (let i = 0; i < parts.length && !point; i++) {
      try { point = await lookup(parts.slice(i).join(' ')); } catch { point = null; }
    }
    cache[key] = point;
    saveCache();
    return point;
  }

  function pin(count, label) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'sponti-pin';
    el.setAttribute('aria-label', label);
    el.innerHTML = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 51C20 51 38 31 38 19A18 18 0 1 0 2 19C2 31 20 51 20 51Z"/></svg><img src="/logo.png" alt="" width="24" height="24">';
    if (count > 1) el.append(text('b', '', String(count)));
    return el;
  }

  function popupContent(group) {
    const box = text('div', 'sponti-map-popup');
    box.append(text('p', 'sponti-map-popup-place', group.venue));
    for (const course of group.courses.slice(0, 4)) {
      const link = document.createElement('a');
      link.className = 'sponti-map-popup-course';
      link.href = '/kurs.html?id=' + encodeURIComponent(course.id);
      const seats = Number(course.seats);
      link.append(text('strong', '', course.title || 'Kurs'),
        text('span', '', dateFmt.format(new Date(course.starts_at)) + ' · ' + chf(course.price)),
        text('em', '', seats === 1 ? 'Noch 1 Platz frei' : 'Noch ' + seats + ' Plätze frei'));
      box.append(link);
    }
    if (group.courses.length > 4) box.append(text('p', 'sponti-map-popup-more', '+ ' + (group.courses.length - 4) + ' weitere Termine'));
    return box;
  }

  // Auf dem Handy etwas weiter herauszoomen, damit die ganze Region sichtbar bleibt.
  const zoomFor = (r) => r.zoom - (canvas.clientWidth < 600 ? 0.7 : 0);

  function setRegion(slug, animate = true) {
    current = REGIONS[slug] ? slug : 'alle';
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mapRegion === current)));
    const r = REGIONS[current];
    if (map) map[animate ? 'flyTo' : 'jumpTo']({center: r.center, zoom: zoomFor(r), duration: 700});
    if (listLink) {
      listLink.href = current === 'alle' ? '/kurse' : '/kurse?ort=' + current;
      listLink.firstChild.textContent = current === 'alle' ? 'Alle Kurse und Workshops als Liste ansehen ' : 'Kurse in ' + r.label + ' als Liste ansehen ';
    }
  }
  buttons.forEach((b) => b.addEventListener('click', () => setRegion(b.dataset.mapRegion)));
  setRegion('zug', false);

  async function loadCourses() {
    const query = new URLSearchParams({select: 'id,title,region,venue,starts_at,price,seats', provider_hidden: 'is.false', order: 'starts_at.asc', limit: '1000'});
    const response = await fetch(SUPABASE + '?' + query, {headers: {apikey: KEY}, signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('Kurse nicht geladen');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Ungültige Antwort');
    const now = Date.now();
    return rows.filter((c) => new Date(c.starts_at).getTime() > now + SALE_LEAD_MS && Number(c.seats) > 0 && String(c.venue || '').trim());
  }

  function loadLibrary() {
    if (window.maplibregl) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = LIB;
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  }

  async function start() {
    status.textContent = 'Karte wird geladen …';
    const coursesPromise = loadCourses().catch(() => null);
    try { await loadLibrary(); } catch { status.textContent = 'Die Karte konnte gerade nicht geladen werden.'; return; }
    const ml = window.maplibregl;
    const r = REGIONS[current];
    map = new ml.Map({
      container: canvas, style: STYLE, center: r.center, zoom: zoomFor(r), minZoom: 7, maxZoom: 17,
      maxBounds: [[5.4, 45.6], [11.0, 48.0]], scrollZoom: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
      attributionControl: {compact: false},
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': 'Strg + Scrollen zum Zoomen der Karte',
        'CooperativeGesturesHandler.MacHelpText': '⌘ + Scrollen zum Zoomen der Karte',
        'CooperativeGesturesHandler.MobileHelpText': 'Mit zwei Fingern die Karte bewegen',
        'NavigationControl.ZoomIn': 'Hineinzoomen',
        'NavigationControl.ZoomOut': 'Herauszoomen'
      }
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new ml.NavigationControl({showCompass: false}), 'top-left');

    const courses = await coursesPromise;
    if (!courses) { status.textContent = 'Die Kurse konnten gerade nicht geladen werden.'; return; }
    if (!courses.length) {
      status.textContent = 'Gerade sind keine Kurse oder Workshops aufgeschaltet. Sobald es freie Plätze gibt, erscheinen sie hier auf der Karte.';
      root.classList.add('is-empty');
      return;
    }
    const groups = new Map();
    for (const c of courses) {
      const key = c.venue.trim().toLocaleLowerCase('de-CH');
      if (!groups.has(key)) groups.set(key, {venue: c.venue.trim(), courses: []});
      groups.get(key).courses.push(c);
    }
    let placed = 0;
    for (const group of groups.values()) {
      const point = await geocode(group.venue);
      if (!point) continue;
      placed += group.courses.length;
      const n = group.courses.length;
      const popup = new ml.Popup({offset: [0, -48], maxWidth: '290px', className: 'sponti-map-popup-wrap', closeButton: true}).setDOMContent(popupContent(group));
      new ml.Marker({element: pin(n, group.venue + ': ' + (n === 1 ? '1 Kurs' : n + ' Kurse')), anchor: 'bottom'})
        .setLngLat(point).setPopup(popup).addTo(map);
    }
    status.textContent = placed === 1 ? '1 Kurs mit freien Plätzen auf der Karte' : placed + ' Kurse mit freien Plätzen auf der Karte';
  }

  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { watcher.disconnect(); start(); }
    }, {rootMargin: '400px 0px'});
    watcher.observe(root);
  } else {
    start();
  }
})();
