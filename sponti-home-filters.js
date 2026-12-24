/* Startseite, «Beliebte Kurse»: Orts- und Datumsauswahl im gleichen Stil wie die
   Filter auf /kurse. Die nativen Felder bleiben als Werte (sponti-popular-courses.js
   liest sie) und als Fallback ohne JavaScript erhalten. */
(function () {
  'use strict';
  const filters = document.querySelector('.sponti-popular-filters');
  const select = filters && filters.querySelector('[data-popular-ort]');
  const dateInput = filters && filters.querySelector('[data-popular-datum]');
  if (!select || !dateInput) return;

  let active = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(className, text) {
    const node = el('button', className, text);
    node.type = 'button';
    return node;
  }
  function close(returnFocus) {
    if (!active) return;
    const current = active;
    active = null;
    current.field.classList.remove('is-open');
    current.menu.hidden = true;
    current.trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) current.trigger.focus();
  }

  // Baut Schalter und Menü neben dem nativen Feld auf.
  function enhance(native, options) {
    const field = native.closest('.sponti-popular-field');
    const trigger = button('sponti-popular-trigger');
    const value = el('span', 'sponti-popular-value');
    const arrow = el('span', 'sponti-popular-arrow', '⌄');
    arrow.setAttribute('aria-hidden', 'true');
    trigger.append(value, arrow);
    trigger.setAttribute('aria-haspopup', options.popup);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', options.id);

    const menu = el('div', 'sponti-popular-menu ' + options.className);
    menu.id = options.id;
    menu.hidden = true;

    const dropdown = {field, trigger, menu};
    function update() {
      value.textContent = options.text();
      trigger.setAttribute('aria-label', options.label + ': ' + value.textContent);
    }
    field.addEventListener('click', (event) => {
      if (menu.contains(event.target)) return;
      const wasOpen = active === dropdown;
      close();
      if (wasOpen) return;
      active = dropdown;
      menu.hidden = false;
      field.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      options.open();
    });
    native.addEventListener('change', update);
    native.hidden = true;
    field.append(trigger, menu);
    field.classList.add('is-enhanced');
    update();
    return dropdown;
  }
  function changed(native) {
    native.dispatchEvent(new Event('change', {bubbles: true}));
  }
  // Bis zwei Werte ausschreiben, danach nur die Anzahl.
  function summary(names, all, plural) {
    if (!names.length) return all;
    return names.length <= 2 ? names.join(', ') : names.length + ' ' + plural;
  }

  // ---------- Ort (mehrere möglich) ----------
  select.multiple = true;
  const search = el('input', 'sponti-popular-search');
  search.type = 'search';
  search.placeholder = 'Ort suchen ...';
  search.setAttribute('aria-label', 'Ort suchen');
  const optionList = el('div', 'sponti-popular-options');
  optionList.setAttribute('role', 'listbox');
  optionList.setAttribute('aria-multiselectable', 'true');
  optionList.setAttribute('aria-label', 'Ort wählen');
  const places = () => [...select.selectedOptions].filter((option) => option.value);

  const optionNodes = [...select.options].map((option) => {
    const node = button('sponti-popular-option' + (option.value ? '' : ' is-all'), option.text);
    node.setAttribute('role', 'option');
    const check = el('span', '', '✓');
    check.setAttribute('aria-hidden', 'true');
    node.append(check);
    node.addEventListener('click', () => {
      if (option.value) {
        option.selected = !option.selected;
        select.options[0].selected = places().length === 0;
      } else select.value = '';
      changed(select);
      if (!option.value) close(true); // sonst offen lassen, damit weitere Orte wählbar sind
    });
    return node;
  });
  optionList.append(...optionNodes);
  function markOptions() {
    const none = places().length === 0;
    optionNodes.forEach((node, index) => {
      const option = select.options[index];
      node.setAttribute('aria-selected', String(option.value ? option.selected : none));
    });
  }
  function searchOptions() {
    const term = search.value.trim().toLowerCase();
    optionNodes.forEach((node, index) => {
      node.hidden = !select.options[index].text.toLowerCase().includes(term);
    });
  }
  select.addEventListener('change', markOptions);
  markOptions();
  const place = enhance(select, {
    id: 'sponti-popular-ort-menu',
    className: 'sponti-popular-menu-ort',
    popup: 'listbox',
    label: 'Ort wählen',
    text: () => summary(places().map((option) => option.text), 'Alle Orte', 'Orte'),
    open() {
      search.value = '';
      searchOptions();
      // Auf Touchgeräten nicht fokussieren, sonst verdeckt die Tastatur die Liste.
      if (window.matchMedia('(hover: hover)').matches) search.focus();
    }
  });
  place.menu.append(search, optionList);
  search.addEventListener('input', searchOptions);
  place.menu.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const nodes = optionNodes.filter((node) => !node.hidden);
    if (!nodes.length) return;
    event.preventDefault();
    const index = nodes.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown' ? index + 1 : (index < 0 ? nodes.length : index) - 1;
    nodes[(next + nodes.length) % nodes.length].focus();
  });

  // ---------- Datum (mehrere möglich, mit Komma getrennt) ----------
  dateInput.type = 'hidden';
  const dates = () => dateInput.value.split(',').filter(Boolean);
  function setDates(values) {
    dateInput.value = values.sort().join(',');
    changed(dateInput);
  }
  // Tage werden als UTC-Datum gerechnet, «heute» gilt in der Schweiz.
  const utc = {timeZone: 'UTC'};
  const monthFormat = new Intl.DateTimeFormat('de-CH', {...utc, month: 'long', year: 'numeric'});
  const longFormat = new Intl.DateTimeFormat('de-CH', {...utc, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
  const shortFormat = new Intl.DateTimeFormat('de-CH', {...utc, day: '2-digit', month: '2-digit', year: 'numeric'});
  const todayFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit'});
  const today = () => todayFormat.format(new Date());
  const parse = (iso) => new Date(iso + 'T00:00:00Z');
  let month = ''; // sichtbarer Monat als JJJJ-MM

  const head = el('div', 'sponti-popular-cal-head');
  const previous = button('sponti-popular-cal-nav', '‹');
  previous.setAttribute('aria-label', 'Vorheriger Monat');
  const title = el('strong');
  title.setAttribute('aria-live', 'polite');
  const next = button('sponti-popular-cal-nav', '›');
  next.setAttribute('aria-label', 'Nächster Monat');
  head.append(previous, title, next);
  const weekdays = el('div', 'sponti-popular-cal-grid sponti-popular-cal-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  weekdays.append(...['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((day) => el('span', '', day)));
  const days = el('div', 'sponti-popular-cal-grid');
  const foot = el('div', 'sponti-popular-cal-foot');
  const todayButton = button('', 'Heute');
  const allButton = button('', 'Alle Daten');
  foot.append(todayButton, allButton);

  function renderMonth() {
    const now = today();
    const first = parse(month + '-01');
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    title.textContent = monthFormat.format(first);
    previous.disabled = month <= now.slice(0, 7);
    days.replaceChildren();
    for (let day = 1; day <= count; day++) {
      const iso = month + '-' + String(day).padStart(2, '0');
      const node = button('sponti-popular-cal-day', String(day));
      if (day === 1) node.style.gridColumnStart = String((first.getUTCDay() + 6) % 7 + 1);
      node.setAttribute('aria-label', longFormat.format(parse(iso)));
      node.setAttribute('aria-pressed', String(dates().includes(iso)));
      node.classList.toggle('is-today', iso === now);
      node.disabled = iso < now;
      node.addEventListener('click', () => {
        const on = !dates().includes(iso);
        setDates(on ? [...dates(), iso] : dates().filter((date) => date !== iso));
        node.setAttribute('aria-pressed', String(on));
      });
      days.append(node);
    }
  }
  function moveMonth(step) {
    const first = parse(month + '-01');
    first.setUTCMonth(first.getUTCMonth() + step);
    month = first.toISOString().slice(0, 7);
    renderMonth();
  }
  const calendar = enhance(dateInput, {
    id: 'sponti-popular-datum-menu',
    className: 'sponti-popular-menu-datum',
    popup: 'dialog',
    label: 'Datum wählen',
    text: () => summary(dates().map((iso) => shortFormat.format(parse(iso))), 'Alle Daten', 'Daten'),
    open() {
      month = (dates().find((iso) => iso >= today()) || today()).slice(0, 7);
      renderMonth();
    }
  });
  calendar.menu.setAttribute('role', 'dialog');
  calendar.menu.setAttribute('aria-label', 'Datum wählen');
  calendar.menu.append(head, weekdays, days, foot);
  previous.addEventListener('click', () => moveMonth(-1));
  next.addEventListener('click', () => moveMonth(1));
  todayButton.addEventListener('click', () => { setDates([today()]); close(true); });
  allButton.addEventListener('click', () => { setDates([]); close(true); });

  document.addEventListener('click', (event) => {
    if (active && !active.field.contains(event.target)) close();
  });
  document.addEventListener('focusin', (event) => {
    if (active && !active.field.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(true);
  });
})();
