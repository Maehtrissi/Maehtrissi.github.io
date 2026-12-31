/*
 * Sponti – Bereich «Abos» im Anbieterkonto (Meine Kurse > Abos)
 * Abos, die der Anbieter seinen eigenen Kunden verkauft, z. B. ein 10er-Abo. Nicht zu verwechseln
 * mit «Abo & Rechnungen» (Tarif von Sponti). Sichtbare Abos stehen auf /anbieterprofil; gekauft
 * wird direkt beim Anbieter (Link, vor Ort oder auf Anfrage). Daten: Tabelle public.provider_passes (docs/migration-anbieter-abos.sql).
 */
(() => {
  'use strict';
  const box = document.querySelector('[data-provider-passes]');
  const dialog = document.querySelector('[data-pass-dialog]');
  if (!box || !dialog) return;
  const MAX = 20;
  const status = box.querySelector('[data-pass-status]');
  const list = box.querySelector('[data-pass-list]');
  const contactHint = box.querySelector('[data-pass-contact]');
  const add = box.querySelector('[data-new-pass]');
  const form = dialog.querySelector('form');
  const title = dialog.querySelector('[data-pass-title]');
  const errorBox = dialog.querySelector('[data-pass-error]');
  const send = form.querySelector('[type="submit"]');
  const root = document.documentElement;
  let rows = [], editing = null, before = '';

  const amount = (value) => 'CHF ' + (Number.isInteger(Number(value)) ? Number(value) : Number(value).toFixed(2));
  const UNIT = {once: '', month: ' pro Monat', year: ' pro Jahr'};
  const table = () => window.SpontiProviderDb.from('provider_passes');
  const saved = (text) => window.SpontiGespeichert?.(text);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function button(label, className, name, onClick) {
    const node = el('button', className, label);
    node.type = 'button';
    node.setAttribute('aria-label', label + ': ' + name);
    node.addEventListener('click', () => onClick(node));
    return node;
  }

  function render() {
    list.replaceChildren(...rows.map((row) => {
      const item = el('article', 'provider-course-item'), info = el('div'), actions = el('div', 'provider-course-actions');
      info.append(el('span', 'provider-course-state' + (row.active ? ' is-active' : ''), row.active ? 'Öffentlich' : 'Ausgeblendet'), el('h3', '', row.name));
      const facts = [amount(row.price) + UNIT[row.billing], row.entries ? (row.entries === 1 ? '1 Eintritt' : row.entries + ' Eintritte') : '', row.validity && 'Gültigkeit: ' + row.validity, row.buy_url && 'mit Link zum Kaufen', row.on_site && 'vor Ort erhältlich'];
      info.append(el('p', '', facts.filter(Boolean).join(' · ')));
      actions.append(
        button('Bearbeiten', 'button account-secondary', row.name, () => open(row)),
        button(row.active ? 'Ausblenden' : 'Veröffentlichen', 'button account-secondary', row.name, (node) => toggle(row, node)),
        button('Löschen', 'account-text-button', row.name, (node) => remove(row, node)));
      item.append(info, actions);
      return item;
    }));
    add.disabled = rows.length >= MAX;
    status.textContent = rows.length >= MAX ? 'Du hast die maximale Anzahl von ' + MAX + ' Abos erreicht.'
      : rows.length ? '' : 'Noch keine Abos erfasst. Sobald du eines veröffentlichst, erscheint in deinem öffentlichen Profil der Reiter «Abos».';
    const profile = document.querySelector('[data-provider-form="profile"]');
    const reachable = ['public_email', 'public_phone', 'website'].some((name) => profile?.elements[name]?.value.trim());
    contactHint.hidden = reachable || !rows.some((row) => row.active && !row.buy_url && !row.on_site);
  }

  async function load() {
    if (!window.SpontiProviderDb) { setTimeout(load, 400); return; }
    if (!rows.length) status.textContent = 'Deine Abos werden geladen …';
    const {data, error} = await table().select('id,name,price,billing,entries,validity,description,buy_url,on_site,active').order('price').order('created_at');
    if (error || !Array.isArray(data)) { status.textContent = 'Deine Abos konnten gerade nicht geladen werden. Bitte lade die Seite neu.'; return; }
    rows = data;
    render();
  }
  // Liste neu laden und die Profilvorschau (anbieter-profile-extras.js) nachziehen.
  async function changed(text) {
    document.dispatchEvent(new CustomEvent('sponti-abos-geaendert'));
    saved(text);
    await load();
  }

  async function toggle(row, node) {
    node.disabled = true;
    const {data, error} = await table().update({active: !row.active, updated_at: new Date().toISOString()}).eq('id', row.id).select('id');
    if (error || !data?.length) { node.disabled = false; status.textContent = 'Das hat nicht geklappt. Bitte versuche es nochmals.'; return; }
    await changed(row.active ? 'Abo ausgeblendet und gespeichert.' : 'Abo veröffentlicht.');
  }
  async function remove(row, node) {
    if (!window.confirm('Abo «' + row.name + '» löschen?\n\nEs verschwindet auch aus deinem öffentlichen Profil.')) return;
    node.disabled = true;
    const {data, error} = await table().delete().eq('id', row.id).select('id');
    if (error || !data?.length) { node.disabled = false; status.textContent = 'Das Abo konnte nicht gelöscht werden. Bitte versuche es nochmals.'; return; }
    await changed('Abo gelöscht.');
  }

  // ---------- Fenster ----------
  const snapshot = () => JSON.stringify([...new FormData(form)]);
  function open(row = null) {
    editing = row;
    form.reset();
    if (row) {
      for (const name of ['name', 'price', 'billing', 'entries', 'validity', 'description', 'buy_url']) form.elements[name].value = row[name] ?? '';
      form.elements.active.checked = row.active;
      form.elements.on_site.checked = row.on_site;
    }
    title.textContent = row ? 'Abo bearbeiten.' : 'Neues Abo erfassen.';
    errorBox.hidden = true;
    root.style.setProperty('--sponti-scrollbar', Math.max(0, window.innerWidth - root.clientWidth) + 'px');
    root.classList.add('sponti-course-dialog-open');
    dialog.showModal();
    dialog.scrollTop = 0;
    before = snapshot();
  }
  function requestClose() {
    if (send.disabled) return;
    if (snapshot() !== before && !window.confirm('Änderungen verwerfen?\n\nDeine Angaben sind noch nicht gespeichert.')) return;
    dialog.close();
  }
  function fail(text) {
    errorBox.textContent = text;
    errorBox.hidden = false;
    errorBox.scrollIntoView({block: 'nearest'});
  }
  add.addEventListener('click', () => open());
  dialog.querySelectorAll('[data-close-pass]').forEach((node) => node.addEventListener('click', requestClose));
  dialog.addEventListener('close', () => root.classList.remove('sponti-course-dialog-open'));
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); requestClose(); });
  dialog.addEventListener('mousedown', (event) => {
    if (event.target !== dialog) return;
    const area = dialog.getBoundingClientRect();
    if (event.clientX >= area.left && event.clientX <= area.right && event.clientY >= area.top && event.clientY <= area.bottom) return;
    event.preventDefault();
    requestClose();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    const text = (name) => form.elements[name].value.trim();
    const values = {name: text('name'), price: Number(text('price')), billing: text('billing'), entries: text('entries') ? Number(text('entries')) : null,
      validity: text('validity'), description: text('description'), buy_url: text('buy_url'), on_site: form.elements.on_site.checked, active: form.elements.active.checked};
    if (!values.name) { fail('Bitte gib dem Abo einen Namen.'); return; }
    errorBox.hidden = true;
    send.disabled = true;
    try {
      const {data, error} = editing
        ? await table().update({...values, updated_at: new Date().toISOString()}).eq('id', editing.id).select('id')
        : await table().insert(values).select('id');
      if (error || !data?.length) throw new Error();
    } catch {
      fail('Das Abo konnte nicht gespeichert werden. Bitte prüfe deine Angaben und versuche es nochmals.');
      return;
    } finally { send.disabled = false; }
    dialog.close();
    await changed(values.active ? 'Abo gespeichert.' : 'Abo gespeichert. Es ist noch nicht öffentlich.');
  });

  box.querySelector('[data-pass-whatsapp]').addEventListener('click', (event) => {
    const company = document.querySelector('[data-provider-form="profile"] [name="company"]')?.value.trim();
    event.currentTarget.href = 'https://wa.me/41794561683?text=' + encodeURIComponent('Hallo Sponti, ich möchte den Verkauf meiner Abos mit euch klären.' + (company ? '\nAnbieter: ' + company : '') + (rows.length ? '\nAbos: ' + rows.map((row) => row.name).join(', ') : ''));
  });
  box.querySelector('[data-pass-profile]').addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelector('[data-board-tab="profile"]')?.click();
    document.querySelector('[data-profile-tab="general"]')?.click();
  });
  document.querySelector('[data-board-tab="passes"]')?.addEventListener('click', load);
})();
