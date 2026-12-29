/* Schnellfilter auf /kurse. Massgebend sind die Filterknöpfe in #sponti-advanced-filters
   (Logik in courses.js); Dropdowns, Kacheln und Regler hier spiegeln und bedienen sie. */
(() => {
  const root = document.querySelector('.sponti-course-discovery');
  const advanced = document.getElementById('sponti-advanced-filters');
  if (!root || !advanced) return;
  const byId = (id) => document.getElementById(id);
  const query = byId('sponti-course-query');
  const params = new URLSearchParams(location.search);
  if (query) query.value = params.get('suche') || '';

  // ---------- Dropdowns mit Mehrfachauswahl ----------
  const isAll = (value) => value === 'all' || value === 'alle';
  const dropdowns = [];
  let active = null;

  function close(returnFocus) {
    if (!active) return;
    const {wrap, trigger} = active;
    active = null;
    wrap.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  }

  function createDropdown(id, attr, plural, searchable) {
    const select = byId(id);
    const host = select && select.closest('label');
    if (!host) return;
    const filterButton = (value) => advanced.querySelector('.filter[data-' + attr + '="' + value + '"]');
    const name = select.getAttribute('aria-label') || 'Auswahl';
    host.classList.add('sponti-dropdown-host');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('div');
    wrap.className = 'sponti-custom-dropdown';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sponti-dropdown-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const label = document.createElement('span');
    label.className = 'sponti-dropdown-value';
    const arrow = document.createElement('span');
    arrow.className = 'sponti-dropdown-arrow' + (searchable ? ' is-search' : '');
    arrow.setAttribute('aria-hidden', 'true');
    const icon = host.querySelector('svg');
    if (icon) trigger.append(icon);
    trigger.append(label, arrow);

    const menu = document.createElement('div');
    menu.className = 'sponti-dropdown-menu';
    let search = null;
    if (searchable) {
      search = document.createElement('input');
      search.type = 'search';
      search.placeholder = 'Ort suchen ...';
      search.className = 'sponti-dropdown-search';
      search.setAttribute('aria-label', 'Ort suchen');
      search.addEventListener('input', filterOptions);
      menu.append(search);
    }
    const list = document.createElement('div');
    list.className = 'sponti-dropdown-options';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-multiselectable', 'true');
    list.setAttribute('aria-label', name);
    const options = [...select.options].map((option) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'sponti-dropdown-option' + (isAll(option.value) ? ' is-all' : '');
      node.setAttribute('role', 'option');
      const check = document.createElement('span');
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '✓';
      node.append(option.text, check);
      // Einzelne Werte lassen sich kombinieren, das Menü bleibt dafür offen.
      node.addEventListener('click', () => {
        filterButton(option.value)?.click();
        sync();
        if (isAll(option.value)) close(true);
      });
      return {node, value: option.value, text: option.text};
    });
    list.append(...options.map((option) => option.node));
    menu.append(list);
    wrap.append(trigger, menu);
    select.after(wrap);

    function filterOptions() {
      const term = search ? search.value.trim().toLowerCase() : '';
      for (const option of options) option.node.hidden = !option.text.toLowerCase().includes(term);
    }
    function update() {
      const selected = options.filter((option) => !isAll(option.value) && filterButton(option.value)?.classList.contains('active'));
      for (const option of options) {
        const on = isAll(option.value) ? selected.length === 0 : selected.includes(option);
        option.node.setAttribute('aria-selected', String(on));
      }
      label.textContent = selected.length === 0 ? options[0].text
        : selected.length <= 2 ? selected.map((option) => option.text).join(', ')
        : selected.length + ' ' + plural;
      trigger.setAttribute('aria-label', name + ': ' + (selected.map((option) => option.text).join(', ') || options[0].text));
    }
    const dropdown = {wrap, trigger, update};

    host.addEventListener('click', (event) => {
      if (wrap.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      trigger.click();
    });
    trigger.addEventListener('click', () => {
      const wasOpen = active === dropdown;
      close();
      if (wasOpen) return;
      active = dropdown;
      wrap.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      if (search) {
        search.value = '';
        filterOptions();
        // Auf Touchgeräten nicht fokussieren, sonst verdeckt die Tastatur die Liste.
        if (window.matchMedia('(hover: hover)').matches) search.focus();
      }
    });
    wrap.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close(true);
    });
    dropdowns.push(dropdown);
  }

  // ---------- Übrige Schnellfilter ----------
  const advancedToday = byId('filter-today');
  const quickToday = byId('sponti-quick-today');
  const advancedPrice = byId('filter-price');
  const quickPrice = byId('sponti-quick-price');

  const resetButton = byId('sponti-reset-filters');
  const hasFilters = () => {
    const url = new URLSearchParams(location.search);
    return ['ort', 'filter', 'datum'].some((key) => url.get(key))
      || [...advanced.querySelectorAll('.filter.active')].some((button) => !isAll(button.dataset.filter || button.dataset.location || button.dataset.day || button.dataset.time))
      || !!document.querySelector('[data-quick-filter][aria-pressed="true"]')
      || !!advancedToday?.checked
      || (!!advancedPrice && advancedPrice.value !== advancedPrice.max);
  };

  function sync() {
    for (const dropdown of dropdowns) dropdown.update();
    document.querySelectorAll('[data-quick-category]').forEach((tile) => {
      tile.setAttribute('aria-pressed', String(!!advanced.querySelector('.filter.active[data-filter="' + tile.dataset.quickCategory + '"]')));
    });
    if (quickToday && advancedToday) quickToday.checked = advancedToday.checked;
    if (resetButton) resetButton.disabled = !hasFilters();
    if (quickPrice && advancedPrice) {
      quickPrice.value = advancedPrice.value;
      quickPrice.style.setProperty('--price-progress', (advancedPrice.value - quickPrice.min) / (quickPrice.max - quickPrice.min) * 100 + '%');
      byId('sponti-quick-price-value').textContent = Number(advancedPrice.value) >= 200 ? 'Alle Preise' : 'CHF ' + advancedPrice.value;
    }
  }
  function scrollToCourses() {
    (byId('course-status') || document.querySelector('.course-grid'))?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  createDropdown('sponti-quick-location', 'location', 'Orte', true);
  createDropdown('sponti-quick-day', 'day', 'Tage');
  createDropdown('sponti-quick-category', 'filter', 'Kategorien');
  createDropdown('sponti-quick-time', 'time', 'Uhrzeiten');

  quickPrice?.addEventListener('input', () => {
    if (advancedPrice) {
      advancedPrice.value = quickPrice.value;
      advancedPrice.dispatchEvent(new Event('input', {bubbles: true}));
      advancedPrice.dispatchEvent(new Event('change', {bubbles: true}));
    }
    sync();
  });
  quickToday?.addEventListener('change', () => {
    if (advancedToday) {
      advancedToday.checked = quickToday.checked;
      advancedToday.dispatchEvent(new Event('change', {bubbles: true}));
    }
    sync();
  });
  document.querySelectorAll('[data-quick-category]').forEach((tile) => tile.addEventListener('click', () => {
    advanced.querySelector('[data-filter="' + tile.dataset.quickCategory + '"]')?.click();
    sync();
    scrollToCourses();
  }));
  // «Dieses Wochenende» usw. schaltet courses.js um; hier nur zu den Treffern springen.
  document.querySelectorAll('[data-quick-filter]').forEach((chip) => chip.addEventListener('click', () => {
    if (chip.getAttribute('aria-pressed') === 'true') scrollToCourses();
  }));
  resetButton?.addEventListener('click', () => {
    close();
    document.dispatchEvent(new Event('sponti:reset-filters'));
    sync();
  });
  byId('sponti-show-courses').addEventListener('click', () => {
    const text = query ? query.value.trim() : '';
    if (text !== (params.get('suche') || '')) {
      const url = new URL(location.href);
      if (text) url.searchParams.set('suche', text);
      else url.searchParams.delete('suche');
      location.assign(url.toString());
      return;
    }
    scrollToCourses();
  });
  query?.closest('form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    byId('sponti-show-courses').click();
  });
  advanced.addEventListener('click', () => setTimeout(sync, 0));
  // courses.js übernimmt Filter aus der Adresse (z. B. ?ort=zug,zuerich) erst nach dem Laden.
  document.addEventListener('sponti:filters-applied', sync);
  document.addEventListener('click', (event) => {
    // Klicks auf die Filterknöpfe löst die Auswahl im Dropdown selbst aus.
    if (active && !active.wrap.contains(event.target) && !advanced.contains(event.target)) close();
  });
  sync();

  // «Heute noch freie Plätze» auf der Startseite: Auf dem Handy liegt der eingeschaltete Filter
  // sonst unterhalb des Bildschirms und es sieht aus, als wäre nichts passiert.
  if (params.get('heute') === '1' && quickToday && window.matchMedia('(max-width:700px)').matches) {
    root.querySelector('.kurse-filter')?.scrollIntoView({block: 'start'});
  }
})();
