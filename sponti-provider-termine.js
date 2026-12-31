/*
 * Sponti – Kalender unter «Meine Kurse» im Anbieterkonto
 * Zeigt alle eigenen Termine, auch Entwürfe, ausgebuchte und vergangene. anbieter-account.js meldet die
 * geladenen Kurse mit «sponti:provider-courses», sponti-provider-participants.js die gebuchten Plätze
 * mit «sponti:provider-participants». Bearbeitet wird über die Knöpfe der Liste, damit es nur einen Weg gibt.
 */
import {createProviderCalendar, createViewSwitch, timeRange} from '/sponti-provider-calendar.js?v=20261231';

const list = document.querySelector('[data-course-list]');
if (list) {
  const KEY = 'sponti-kursansicht';
  const TONES = {Entwurf: 'draft', Ausgebucht: 'full', Vorbei: 'past'};
  let courses = [], booked = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }
  const listItem = (id) => [...list.children].find((item) => item.dataset.courseId === String(id));

  function renderItem({course, start, end}) {
    const node = el('article', 'spc-item'), info = el('div', 'spc-item-info'), actions = el('div', 'spc-item-actions');
    const free = Math.max(0, Number(course.seats) || 0), taken = booked?.get(String(course.id)) || 0;
    info.append(
      el('span', 'provider-course-state' + (['Entwurf', 'Vorbei'].includes(course.state) ? '' : ' is-active'), course.state),
      el('h3', '', course.title),
      el('p', '', [timeRange(start, end), course.venue].filter(Boolean).join(' · ')),
      el('p', '', [booked && taken + ' gebucht', free + ' frei'].filter(Boolean).join(' · ')));
    const edit = el('button', 'button account-secondary', 'Bearbeiten'), open = el('button', 'account-text-button', 'In der Liste öffnen');
    edit.type = open.type = 'button';
    edit.addEventListener('click', () => [...(listItem(course.id)?.querySelectorAll('.provider-course-actions button') || [])].find((b) => b.textContent === 'Bearbeiten')?.click());
    open.addEventListener('click', () => {
      view.set('list');
      const item = listItem(course.id);
      if (!item) return;
      item.tabIndex = -1;
      item.focus({preventScroll: true});
      item.scrollIntoView({block: 'center'});
    });
    actions.append(edit, open);
    node.append(info, actions);
    return node;
  }

  const legend = el('ul', 'spc-legend');
  [['', 'Veröffentlicht'], [' is-full', 'Ausgebucht'], [' is-draft', 'Entwurf'], [' is-past', 'Vorbei']].forEach(([tone, label]) => {
    const row = el('li');
    row.append(el('i', 'spc-chip' + tone), label);
    legend.append(row);
  });
  const calendar = createProviderCalendar({renderItem, legend}), box = calendar.root;

  let saved = '';
  try { saved = localStorage.getItem(KEY) || ''; } catch { /* ohne Speicher startet die Liste */ }
  let ready = false;
  const show = (key) => {
    list.hidden = key === 'calendar' && courses.length > 0;
    box.hidden = !list.hidden;
    if (ready) try { localStorage.setItem(KEY, key); } catch { /* nur für diesen Besuch */ }
    current = key;
  };
  let current = 'list';
  const view = createViewSwitch(saved, show);
  ready = true;
  list.before(view.box, box);

  function update() {
    view.box.hidden = !courses.length;
    show(current);
    calendar.update(courses.map((course) => ({
      course, title: course.title, start: new Date(course.starts_at), end: course.ends_at ? new Date(course.ends_at) : null, tone: TONES[course.state]
    })).filter((event) => Number.isFinite(event.start.getTime())));
  }
  document.addEventListener('sponti:provider-courses', (event) => { courses = event.detail; update(); });
  document.addEventListener('sponti:provider-participants', (event) => { booked = event.detail; update(); });
  courses = window.SpontiProviderCourses || [];
  update();
}
