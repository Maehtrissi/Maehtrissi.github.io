/*
 * Sponti – Bereich «Statistik» im Anbieterkonto
 * Aufrufe der Kursseiten, gebuchte Plätze und Umsatz der eigenen Kurse
 * (RPC public.provider_course_statistics, Client: window.SpontiProviderDb).
 * Gezählt werden die Aufrufe in course-detail.js über count_course_view.
 */
(() => {
  'use strict';
  const box = document.querySelector('[data-provider-statistics]');
  if (!box) return;
  const status = box.querySelector('[data-stat-status]');
  const content = box.querySelector('[data-stat-content]');
  const filter = box.querySelector('[data-stat-filter]');

  const DAY = 86400000;
  const number = new Intl.NumberFormat('de-CH');
  const money = (n) => 'CHF ' + new Intl.NumberFormat('de-CH', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}).format(n);
  const format = (options) => { const f = new Intl.DateTimeFormat('de-CH', {timeZone: 'UTC', ...options}); return (ms) => f.format(ms); };
  const shortDay = format({day: 'numeric', month: 'numeric'});
  const longDay = format({weekday: 'short', day: 'numeric', month: 'long'});
  const shortMonth = format({month: 'short'});
  const longMonth = format({month: 'long', year: 'numeric'});
  const fullDate = format({day: 'numeric', month: 'long', year: 'numeric'});
  const toMs = (day) => Date.parse(day + 'T00:00:00Z');

  let period = '30';
  let data = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }

  // Zeitabschnitte: 30 Tage = pro Tag, 3 Monate = pro Woche, 12 Monate = pro Monat.
  function buckets(today) {
    const list = [];
    if (period === '365') {
      const now = new Date(today);
      for (let i = 11; i >= 0; i--) {
        const from = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1);
        const to = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1);
        list.push({from, to, short: shortMonth(from), long: longMonth(from)});
      }
    } else {
      const [count, size] = period === '90' ? [13, 7] : [30, 1];
      for (let i = count - 1; i >= 0; i--) {
        const to = today + DAY - i * size * DAY;
        const from = to - size * DAY;
        list.push({from, to, short: shortDay(from), long: size === 1 ? longDay(from) : shortDay(from) + ' bis ' + shortDay(to - DAY)});
      }
    }
    return list.map((b) => ({...b, views: 0, seats: 0, amount: 0}));
  }

  function tile(label, value, note) {
    const node = el('div', 'sponti-stat-tile');
    node.append(el('span', '', label), el('strong', '', value));
    if (note) node.append(el('small', '', note));
    return node;
  }

  function chart(title, key, list, one, many) {
    const node = el('figure', 'sponti-stat-chart is-' + key);
    const caption = el('figcaption');
    const readout = el('span', 'sponti-stat-readout');
    caption.append(el('strong', '', title), readout);
    const max = Math.max(...list.map((b) => b[key]));
    const total = list.reduce((sum, b) => sum + b[key], 0);
    const plot = el('div', 'sponti-stat-plot');
    plot.setAttribute('role', 'img');
    plot.setAttribute('aria-label', title + ': insgesamt ' + number.format(total) + '. Einzelne Werte stehen unten in der Tabelle.');
    const step = list.length > 20 ? 7 : list.length > 12 ? 3 : 1;
    const show = (b, column) => {
      plot.querySelector('.is-active')?.classList.remove('is-active');
      column?.classList.add('is-active');
      readout.textContent = b ? b.long + ': ' + number.format(b[key]) + ' ' + (b[key] === 1 ? one : many) : '';
    };
    list.forEach((b, i) => {
      const column = el('div', 'sponti-stat-column');
      const area = el('div', 'sponti-stat-area');
      const bar = el('i');
      bar.style.height = (max ? (b[key] / max) * 100 : 0) + '%';
      if (b[key]) bar.className = 'has-value';
      if (b[key] && b[key] === max && list.findIndex((x) => x[key] === max) === i) {
        area.append(el('b', '', number.format(max)));
      }
      area.append(bar);
      // Beschriftung vom neusten Wert her, damit der letzte Balken immer eine hat.
      column.append(area, el('span', '', (list.length - 1 - i) % step === 0 ? b.short : ''));
      column.addEventListener('pointerenter', () => show(b, column));
      column.addEventListener('click', () => show(b, column));
      plot.append(column);
    });
    plot.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') show(null); });
    node.append(caption, plot);
    return node;
  }

  function table(head, rows, className) {
    const node = el('table', 'sponti-stat-table' + (className ? ' ' + className : ''));
    const headRow = el('tr');
    head.forEach((h) => { const th = el('th', '', h); th.scope = 'col'; headRow.append(th); });
    const thead = el('thead');
    thead.append(headRow);
    const body = el('tbody');
    rows.forEach((cells) => {
      const row = el('tr');
      cells.forEach((cell, i) => {
        const node = el(i ? 'td' : 'th', '', i ? cell : null);
        if (!i) { node.scope = 'row'; node.append(...[].concat(cell)); }
        row.append(node);
      });
      body.append(row);
    });
    node.append(thead, body);
    return node;
  }

  function render() {
    const today = toMs(data.today);
    const list = buckets(today);
    const from = list[0].from;
    const titles = new Map(data.courses.map((c) => [c.id, String(c.title || 'Kurs').trim()]));
    const groups = new Map();
    // Mehrere Termine desselben Kurses stehen als eine Zeile da.
    for (const title of titles.values()) {
      const group = groups.get(title) || {title, dates: 0, views: 0, seats: 0, amount: 0};
      group.dates += 1;
      groups.set(title, group);
    }
    const sum = {views: 0, seats: 0, amount: 0};
    for (const row of data.days) {
      const ms = toMs(row.day);
      const bucket = list.find((b) => ms >= b.from && ms < b.to);
      if (!bucket) continue;
      const group = groups.get(titles.get(row.course_id));
      for (const key of ['views', 'seats', 'amount']) {
        const value = Number(row[key]) || 0;
        bucket[key] += value; sum[key] += value;
        if (group) group[key] += value;
      }
    }

    const nodes = [];
    const tiles = el('div', 'sponti-stat-tiles');
    tiles.append(
      tile('Aufrufe', number.format(sum.views), 'deiner Kursseiten'),
      tile('Gebuchte Plätze', number.format(sum.seats), 'ohne Stornierungen'),
      tile('Umsatz', money(sum.amount), 'vor Abzug der Provision'));
    nodes.push(tiles);

    const since = toMs(data.views_since);
    if (from < since) nodes.push(el('p', 'account-help sponti-stat-since', 'Aufrufe zählen wir seit dem ' + fullDate(since) + '. Deine eigenen Besuche zählen nicht mit, solange du hier angemeldet bist.'));

    if (sum.views || sum.seats) {
      const charts = el('div', 'sponti-stat-charts');
      charts.append(
        chart('Aufrufe', 'views', list, 'Aufruf', 'Aufrufe'),
        chart('Gebuchte Plätze', 'seats', list, 'Platz', 'Plätze'));
      nodes.push(charts);

      const rows = [...groups.values()].filter((g) => g.views || g.seats)
        .sort((a, b) => b.seats - a.seats || b.views - a.views || a.title.localeCompare(b.title, 'de'));
      nodes.push(el('h3', '', 'Nach Kurs'));
      nodes.push(table(['Kurs', 'Aufrufe', 'Plätze', 'Umsatz'], rows.map((g) => [
        [el('span', '', g.title), ...(g.dates > 1 ? [el('small', '', g.dates + ' Termine')] : [])],
        number.format(g.views), number.format(g.seats), money(g.amount)])));

      const details = el('details', 'sponti-stat-details');
      details.append(el('summary', '', 'Verlauf als Tabelle'),
        table(['Zeitraum', 'Aufrufe', 'Plätze', 'Umsatz'], [...list].reverse().map((b) => [
          b.long, number.format(b.views), number.format(b.seats), money(b.amount)])));
      nodes.push(details);
    } else {
      nodes.push(el('p', 'sponti-stat-empty', data.courses.length
        ? 'In diesem Zeitraum gibt es noch keine Aufrufe oder Buchungen.'
        : 'Sobald dein erster Kurs online ist, siehst du hier, wie oft er angeschaut und gebucht wird.'));
    }
    content.replaceChildren(...nodes);
    content.hidden = false;
  }

  async function load() {
    const db = window.SpontiProviderDb;
    if (!db) { setTimeout(load, 400); return; }
    if (!data) status.textContent = 'Statistik wird geladen …';
    const {data: result, error} = await db.rpc('provider_course_statistics');
    if (error || !result || !Array.isArray(result.days)) {
      if (!data) status.textContent = 'Die Statistik konnte gerade nicht geladen werden. Bitte lade die Seite neu.';
      return;
    }
    data = result;
    status.textContent = '';
    filter.hidden = false;
    render();
  }

  filter.addEventListener('click', (event) => {
    const button = event.target.closest('[data-stat-period]');
    if (!button || !data) return;
    period = button.dataset.statPeriod;
    filter.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    render();
  });
  document.querySelector('[data-board-tab="statistics"]')?.addEventListener('click', load);
})();
