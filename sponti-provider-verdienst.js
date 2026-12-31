/*
 * Sponti – Bereich «Verdienst» im Anbieterkonto
 * Was dem Anbieter pro Kurstermin nach der Provision bleibt, mit Abrechnung
 * zum Drucken (oder als PDF) und als CSV. Daten: RPC public.provider_course_earnings,
 * eine Zeile pro bezahlte Buchung, ohne Kundendaten. Gezählt wird am Tag der Buchung,
 * weil der Anteil dann dem Stripe-Konto gutgeschrieben wird.
 */
(() => {
  'use strict';
  const box = document.querySelector('[data-provider-earnings]');
  if (!box) return;
  const status = box.querySelector('[data-earn-status]');
  const tools = box.querySelector('[data-earn-tools]');
  const content = box.querySelector('[data-earn-content]');
  const select = box.querySelector('[data-earn-period]');

  const zone = {timeZone: 'Europe/Zurich'};
  const amount = new Intl.NumberFormat('de-CH', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const date = new Intl.DateTimeFormat('de-CH', {...zone, day: '2-digit', month: '2-digit', year: 'numeric'});
  const dateTime = new Intl.DateTimeFormat('de-CH', {...zone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  const monthKey = new Intl.DateTimeFormat('sv-SE', {...zone, year: 'numeric', month: '2-digit'});
  const monthName = (key) => new Intl.DateTimeFormat('de-CH', {timeZone: 'UTC', month: 'long', year: 'numeric'}).format(new Date(key + '-01T00:00:00Z'));
  const cents = (value) => Math.round(Number(value) * 100) || 0;
  const chf = (value) => amount.format(value / 100);
  const NOTE = 'Buchungen zählen am Tag, an dem sie bezahlt wurden. Zurückerstattete Buchungen zählen nicht mit. Die Monatsgebühr ist nicht abgezogen.';
  let bookings = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  const places = (n) => (n === 1 ? '1 Platz' : n + ' Plätze');
  const chosen = () => bookings.filter((b) => b.month.startsWith(select.value));
  const periodName = () => select.options[select.selectedIndex].textContent;
  function total(rows) {
    return rows.reduce((sum, r) => ({seats: sum.seats + r.seats, paid: sum.paid + r.paid, fee: sum.fee + r.fee, share: sum.share + r.share}), {seats: 0, paid: 0, fee: 0, share: 0});
  }

  function fillPeriods() {
    const before = select.value;
    const months = [...new Set(bookings.map((b) => b.month))].sort().reverse();
    const years = [...new Set(months.map((m) => m.slice(0, 4)))];
    select.replaceChildren(new Option('Gesamt', ''), ...years.map((y) => new Option('Jahr ' + y, y)), ...months.map((m) => new Option(monthName(m), m)));
    select.value = [...select.options].some((o) => o.value === before) ? before : '';
  }

  function render() {
    const rows = chosen();
    const sum = total(rows);
    const tiles = el('div', 'sponti-stat-tiles');
    [['Dein Anteil', sum.share, 'nach Abzug der Provision'], ['Kunden haben bezahlt', sum.paid, places(sum.seats)], ['Provision', sum.fee, 'an Sponti']].forEach(([label, value, note]) => {
      const tile = el('div', 'sponti-stat-tile');
      tile.append(el('span', '', label), el('strong', '', 'CHF ' + chf(value)), el('small', '', note));
      tiles.append(tile);
    });

    const courses = new Map();
    for (const row of rows) {
      if (!courses.has(row.course)) courses.set(row.course, []);
      courses.get(row.course).push(row);
    }
    const table = el('table', 'sponti-stat-table sponti-earn-table');
    const head = el('tr');
    ['Kurs', 'Bezahlt', 'Provision', 'Dein Anteil'].forEach((text) => { const th = el('th', '', text); th.scope = 'col'; head.append(th); });
    const thead = el('thead');
    thead.append(head);
    const body = el('tbody');
    [...courses.values()].sort((a, b) => b[0].start - a[0].start).forEach((group) => {
      const s = total(group);
      const late = group.filter((r) => r.late).reduce((n, r) => n + r.seats, 0);
      const row = el('tr');
      const name = el('th');
      name.scope = 'row';
      name.append(el('span', '', group[0].title), el('small', '', dateTime.format(group[0].start) + ' · ' + places(s.seats)));
      if (late) name.append(el('small', '', 'davon ' + places(late) + ' kurzfristig abgesagt, ohne Rückerstattung'));
      row.append(name, el('td', '', chf(s.paid)), el('td', '', chf(s.fee)), el('td', 'is-share', chf(s.share)));
      body.append(row);
    });
    table.append(thead, body);
    content.replaceChildren(tiles, el('h3', '', 'Nach Kurs, in CHF'), table, el('p', 'account-help', NOTE));
    content.hidden = false;
  }

  const HEAD = ['Bezahlt am', 'Kurs', 'Kurstermin', 'Plätze', 'Bezahlt CHF', 'Provision CHF', 'Dein Anteil CHF', 'Buchungsnummer'];
  const cells = (r) => [date.format(r.booked), r.title, dateTime.format(r.start), String(r.seats), (r.paid / 100).toFixed(2), (r.fee / 100).toFixed(2), (r.share / 100).toFixed(2), r.id];
  const sorted = () => chosen().sort((a, b) => a.booked - b.booked);

  function downloadCsv() {
    const escape = (value) => '"' + String(value).replace(/"/g, '""') + '"';
    const lines = [HEAD, ...sorted().map(cells)].map((line) => line.map(escape).join(';'));
    const link = el('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], {type: 'text/csv;charset=utf-8'}));
    link.download = 'Sponti Abrechnung ' + periodName() + '.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function print() {
    const tab = window.open('', '_blank');
    if (!tab) { status.textContent = 'Dein Browser hat das neue Fenster blockiert. Bitte erlaube Pop-ups für Sponti und versuche es nochmals.'; return; }
    const rows = sorted();
    const sum = total(rows);
    const company = document.querySelector('[data-provider-form="profile"] [name="company"]')?.value.trim() || '';
    const doc = tab.document;
    doc.title = 'Sponti Abrechnung ' + periodName();
    const style = doc.createElement('style');
    style.textContent = '@page{size:A4 landscape;margin:14mm}body{font:12px/1.45 Arial,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#444}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}th{background:#f1f1f1}.n{text-align:right;white-space:nowrap}tfoot td{font-weight:700}td:last-child{font-size:10px}tr{break-inside:avoid}';
    doc.head.append(style);
    const add = (parent, tag, text, className) => { const node = doc.createElement(tag); if (text != null) node.textContent = text; if (className) node.className = className; parent.append(node); return node; };
    add(doc.body, 'h1', 'Abrechnung ' + periodName());
    add(doc.body, 'p', [company, 'erstellt am ' + date.format(new Date()), 'Vermittlung über Sponti'].filter(Boolean).join(' · '));
    const table = add(doc.body, 'table');
    const line = (parent, tag, values) => { const tr = add(parent, 'tr'); values.forEach((v, i) => add(tr, tag, v, i > 2 && i < 7 ? 'n' : '')); };
    line(add(table, 'thead'), 'th', HEAD);
    const body = add(table, 'tbody');
    rows.forEach((r) => line(body, 'td', cells(r)));
    line(add(table, 'tfoot'), 'td', ['Total', '', '', String(sum.seats), (sum.paid / 100).toFixed(2), (sum.fee / 100).toFixed(2), (sum.share / 100).toFixed(2), '']);
    add(doc.body, 'p', NOTE).style.marginTop = '14px';
    tab.focus();
    setTimeout(() => tab.print(), 250);
  }

  async function load() {
    const db = window.SpontiProviderDb;
    if (!db) { setTimeout(load, 400); return; }
    if (!bookings) status.textContent = 'Dein Verdienst wird geladen …';
    const {data, error} = await db.rpc('provider_course_earnings');
    if (error || !Array.isArray(data)) {
      if (!bookings) status.textContent = 'Dein Verdienst konnte gerade nicht geladen werden. Bitte lade die Seite neu.';
      return;
    }
    bookings = data.map((b) => ({id: b.booking_id, course: b.course_id, title: String(b.title || 'Kurs').trim(), start: new Date(b.starts_at), booked: new Date(b.booked_at),
      month: monthKey.format(new Date(b.booked_at)), seats: Number(b.quantity) || 0, paid: cents(b.paid_chf), fee: cents(b.commission_chf), share: cents(b.share_chf), late: !!b.late_cancelled}));
    tools.hidden = !bookings.length;
    if (!bookings.length) {
      status.textContent = 'Noch keine bezahlten Buchungen. Nach der ersten siehst du hier, was dir pro Kurs bleibt.';
      content.hidden = true;
      return;
    }
    status.textContent = '';
    fillPeriods();
    render();
  }

  select.addEventListener('change', render);
  box.querySelector('[data-earn-csv]').addEventListener('click', downloadCsv);
  box.querySelector('[data-earn-print]').addEventListener('click', print);
  document.querySelector('[data-board-tab="earnings"]')?.addEventListener('click', load);
})();
