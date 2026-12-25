/* Website-Vorlage für Kursanbieter: lädt die freien Termine des Anbieters von Sponti
   und zeigt den nächsten im Einstieg und alle in der Liste. Gebucht wird auf Sponti. */
(function () {
  'use strict';
  const API = 'https://ehifskiigrfpxeiruyxr.supabase.co';
  const KEY = 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
  const SALE_LEAD_MS = 2 * 60 * 60 * 1000; // gleiche Buchungsfrist wie auf /kurse
  const page = JSON.parse(document.getElementById('seite-daten').textContent);
  const next = document.querySelector('[data-naechster]');
  const list = document.querySelector('[data-termine]');
  const empty = document.querySelector('[data-termine-leer]');
  const emptyText = empty.querySelector('p');
  const dialog = document.querySelector('[data-beispiel-hinweis]');

  const zone = {timeZone: 'Europe/Zurich'};
  const dayFormat = new Intl.DateTimeFormat('de-CH', {...zone, day: 'numeric'});
  const dateFormat = new Intl.DateTimeFormat('de-CH', {...zone, weekday: 'short', day: 'numeric', month: 'short'});
  const longFormat = new Intl.DateTimeFormat('de-CH', {...zone, weekday: 'long', month: 'long'});
  const timeFormat = new Intl.DateTimeFormat('de-CH', {...zone, hour: '2-digit', minute: '2-digit'});

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  const seatText = (course) => Number(course.seats) === 1 ? 'Noch 1 Platz frei' : Math.floor(Number(course.seats)) + ' Plätze frei';
  function priceText(value) {
    const price = Number(value);
    if (!Number.isFinite(price) || price <= 0) return 'Kostenlos';
    return 'CHF ' + (Number.isInteger(price) ? price : price.toFixed(2));
  }
  function timeText(course) {
    const start = new Date(course.starts_at);
    const end = course.ends_at ? new Date(course.ends_at) : null;
    return end && end > start ? timeFormat.format(start) + ' bis ' + timeFormat.format(end) + ' Uhr' : timeFormat.format(start) + ' Uhr';
  }
  function bookButton(course) {
    const label = course.title + ', ' + dateFormat.format(new Date(course.starts_at));
    let button;
    if (page.beispiel) {
      button = el('button', 'knopf', 'Platz buchen');
      button.type = 'button';
      button.addEventListener('click', () => dialog.showModal());
    } else {
      button = el('a', 'knopf', 'Platz buchen');
      button.href = '/kurs.html?id=' + encodeURIComponent(String(course.id));
    }
    button.setAttribute('aria-label', 'Platz buchen: ' + label);
    return button;
  }

  // Beispieltermine liegen immer ein paar Tage in der Zukunft (Uhrzeit in der Schweiz).
  function exampleDate(days, time) {
    const day = new Intl.DateTimeFormat('en-CA', {...zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(Date.now() + days * 86400000));
    const utc = new Date(day + 'T' + time + ':00Z');
    const [hour, minute] = timeFormat.format(utc).split(':').map(Number);
    const [wantedHour, wantedMinute] = time.split(':').map(Number);
    const shift = ((hour * 60 + minute) - (wantedHour * 60 + wantedMinute) + 1440) % 1440;
    return new Date(utc.getTime() - shift * 60000).toISOString();
  }

  async function loadCourses() {
    if (page.beispiel) {
      return page.beispiel_kurse.map((course) => ({...course, starts_at: exampleDate(course.tage, course.von), ends_at: exampleDate(course.tage, course.bis)}));
    }
    const query = new URLSearchParams({
      select: 'id,title,starts_at,ends_at,price,seats',
      provider_id: 'eq.' + page.anbieter_id,
      status: 'eq.published',
      archived_at: 'is.null',
      seats: 'gt.0',
      starts_at: 'gt.' + new Date(Date.now() + SALE_LEAD_MS).toISOString(),
      order: 'starts_at.asc',
      limit: '30'
    });
    const response = await fetch(API + '/rest/v1/courses?' + query, {headers: {apikey: KEY}, signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }

  function showNext(course) {
    const start = new Date(course.starts_at);
    const parts = Object.fromEntries(longFormat.formatToParts(start).map((part) => [part.type, part.value]));
    const info = el('div');
    info.append(el('strong', '', course.title), el('div', '', parts.weekday + ', ' + timeText(course)), el('div', '', seatText(course)));
    const day = el('div', 'tag');
    day.append(el('b', '', dayFormat.format(start).replace(/\.$/, '') + '.'), parts.month);
    next.classList.remove('leer');
    next.replaceChildren(day, info, bookButton(course));
  }
  function row(course) {
    const item = el('li', 'termin');
    const info = el('div', 'termin-kurs');
    info.append(el('h3', '', course.title), el('p', '', timeText(course)));
    item.append(
      el('span', 'termin-datum', dateFormat.format(new Date(course.starts_at))),
      info,
      el('span', 'termin-plaetze' + (Number(course.seats) <= 2 ? ' knapp' : ''), seatText(course)),
      el('span', 'termin-preis', priceText(course.price)),
      bookButton(course)
    );
    return item;
  }

  async function start() {
    let courses = [];
    try {
      courses = await loadCourses();
    } catch {
      emptyText.textContent = 'Die Termine lassen sich gerade nicht laden. Lade die Seite neu oder melde dich direkt.';
    }
    list.hidden = courses.length === 0;
    empty.hidden = courses.length > 0;
    list.replaceChildren(...courses.map(row));
    if (courses.length) showNext(courses[0]);
    list.setAttribute('aria-busy', 'false');
  }
  start();

  // Farbwahl auf Beispielseiten
  const swatches = [...document.querySelectorAll('[data-farbe-waehlen]')];
  swatches.forEach((button) => button.addEventListener('click', () => {
    document.documentElement.dataset.farbe = button.dataset.farbeWaehlen;
    swatches.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
  }));
})();
