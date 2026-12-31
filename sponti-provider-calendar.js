/*
 * Sponti – Monatskalender eines Kursanbieters
 * Eine Darstellung für zwei Orte: die Anbieterseite (sponti-provider-profile.js) und
 * «Meine Kurse» im Anbieterkonto (sponti-provider-termine.js). Stile: sponti-provider-calendar.css.
 * Oben der Monat, darunter die Termine des gewählten Tages. Alle Tage gelten in Schweizer Zeit.
 */
const zone = {timeZone: 'Europe/Zurich'};
const keyFormat = new Intl.DateTimeFormat('sv-SE', {...zone, year: 'numeric', month: '2-digit', day: '2-digit'});
const timeFormat = new Intl.DateTimeFormat('de-CH', {...zone, hour: '2-digit', minute: '2-digit'});
const utc = (options) => { const f = new Intl.DateTimeFormat('de-CH', {timeZone: 'UTC', ...options}); return (key) => f.format(new Date(key + 'T12:00:00Z')); };
const longDay = utc({weekday: 'long', day: 'numeric', month: 'long'});
const shortDay = utc({day: 'numeric', month: 'long'});
const monthTitle = utc({month: 'long', year: 'numeric'});
const VISIBLE = 3;

const dayKey = (date) => keyFormat.format(date);
const count = (n) => (n === 1 ? '1 Termin' : n + ' Termine');
function shiftMonth(month, by) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
}
function button(className, text, label) {
  const node = el('button', className, text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  return node;
}

export function timeRange(start, end) {
  if (!end || !(end > start)) return timeFormat.format(start) + ' Uhr';
  const sameDay = dayKey(start) === dayKey(end);
  return timeFormat.format(start) + (sameDay ? ' – ' : ' bis ' + shortDay(dayKey(end)) + ', ') + timeFormat.format(end);
}

/* Umschalter «Liste | Kalender». */
export function createViewSwitch(current, onChange) {
  const box = el('div', 'spc-switch');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Ansicht der Termine');
  const icons = {
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>'
  };
  const buttons = [['list', 'Liste'], ['calendar', 'Kalender']].map(([key, label]) => {
    const node = button('');
    node.dataset.view = key;
    node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[key] + '</svg><span>' + label + '</span>';
    node.addEventListener('click', () => set(key));
    box.append(node);
    return node;
  });
  function set(key) {
    buttons.forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.view === key)));
    onChange(key);
  }
  set(current === 'calendar' ? 'calendar' : 'list');
  return {box, set};
}

/*
 * events: [{title, start: Date, tone?: 'draft' | 'full' | 'past', note?: string, ...}]
 * renderItem(event) liefert die Darstellung eines Termins unter dem Kalender.
 * legend: optionale Erklärung der Farben, steht direkt unter dem Monat.
 * futureOnly: Monate vor heute sind nicht wählbar (öffentliche Seite).
 */
export function createProviderCalendar({renderItem, futureOnly = false, legend = null}) {
  const root = el('div', 'spc');
  let days = new Map(), month = null, selected = null;

  function choose(key, focus) {
    selected = key;
    month = key.slice(0, 7);
    render();
    if (focus) root.querySelector('[data-day="' + key + '"]')?.focus({preventScroll: true});
  }
  function go(target, focus) {
    month = target;
    const inMonth = [...days.keys()].filter((key) => key.startsWith(month)).sort();
    const today = dayKey(new Date());
    selected = inMonth.find((key) => key >= today) || inMonth[0] || null;
    render();
    const control = root.querySelector('[data-go="' + focus + '"]');
    if (focus) (control.disabled ? root.querySelector('[data-go="next"]') : control).focus({preventScroll: true});
  }

  function cell(key, today) {
    const events = days.get(key) || [], other = !key.startsWith(month);
    const node = events.length && !other ? button('spc-day') : el('div', 'spc-day');
    node.classList.toggle('is-other', other);
    node.classList.toggle('is-past', key < today);
    node.classList.toggle('is-today', key === today);
    node.append(el('span', 'spc-number', Number(key.slice(8))));
    if (other) { node.setAttribute('aria-hidden', 'true'); return node; }
    if (key === today) node.setAttribute('aria-current', 'date');
    if (!events.length) return node;
    node.dataset.day = key;
    node.setAttribute('aria-pressed', String(key === selected));
    node.setAttribute('aria-label', longDay(key) + ', ' + count(events.length));
    const chips = el('span', 'spc-chips');
    events.slice(0, VISIBLE).forEach((event) => {
      const chip = el('span', 'spc-chip' + (event.tone ? ' is-' + event.tone : ''));
      chip.append(el('b', '', timeFormat.format(event.start)), el('span', '', event.title));
      chips.append(chip);
    });
    if (events.length > VISIBLE) chips.append(el('span', 'spc-rest', '+' + (events.length - VISIBLE) + ' weitere'));
    node.append(chips);
    node.addEventListener('click', () => choose(key, true));
    return node;
  }

  function render() {
    const today = dayKey(new Date()), thisMonth = today.slice(0, 7);
    const head = el('div', 'spc-head'), title = el('strong', 'spc-title', monthTitle(month + '-01'));
    title.setAttribute('aria-live', 'polite');
    const back = button('spc-arrow', '‹', 'Vorheriger Monat'), next = button('spc-arrow', '›', 'Nächster Monat'), now = button('spc-now', 'Heute', 'Zum aktuellen Monat');
    back.dataset.go = 'back'; next.dataset.go = 'next'; now.dataset.go = 'now';
    back.disabled = futureOnly && month <= thisMonth;
    now.disabled = month === thisMonth;
    back.addEventListener('click', () => go(shiftMonth(month, -1), 'back'));
    next.addEventListener('click', () => go(shiftMonth(month, 1), 'next'));
    now.addEventListener('click', () => go(thisMonth, 'now'));
    head.append(title, now, back, next);

    const grid = el('div', 'spc-grid');
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((name) => { const node = el('span', 'spc-weekday', name); node.setAttribute('aria-hidden', 'true'); grid.append(node); });
    const first = new Date(month + '-01T12:00:00Z');
    first.setUTCDate(1 - (first.getUTCDay() + 6) % 7);
    const end = shiftMonth(month, 1) + '-01';
    for (let key = first.toISOString().slice(0, 10), i = 0; key < end || i % 7; i++) {
      grid.append(cell(key, today));
      first.setUTCDate(first.getUTCDate() + 1);
      key = first.toISOString().slice(0, 10);
    }

    const agenda = el('div', 'spc-agenda');
    if (selected) {
      agenda.append(el('p', 'spc-agenda-title', longDay(selected)), ...days.get(selected).map(renderItem));
    } else {
      agenda.append(el('p', 'spc-empty', 'In diesem Monat gibt es keine Termine.'));
      const upcoming = [...days.keys()].sort().find((key) => key >= today && key.slice(0, 7) !== month);
      if (upcoming) {
        const jump = button('spc-jump', 'Zum nächsten Termin am ' + shortDay(upcoming));
        jump.addEventListener('click', () => choose(upcoming, true));
        agenda.append(jump);
      }
    }
    root.replaceChildren(head, grid, ...(legend ? [legend] : []), agenda);
  }

  function update(events) {
    days = new Map();
    [...events].sort((a, b) => a.start - b.start).forEach((event) => {
      const key = dayKey(event.start);
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(event);
    });
    if (month && (!selected || days.has(selected))) { if (selected) render(); else go(month); return; }
    if (month) { go(month); return; }
    // Beim ersten Öffnen: Monat mit dem nächsten Termin, sonst der aktuelle.
    const today = dayKey(new Date()), upcoming = [...days.keys()].sort().find((key) => key >= today);
    if (upcoming) choose(upcoming); else go(today.slice(0, 7));
  }
  return {root, update};
}
