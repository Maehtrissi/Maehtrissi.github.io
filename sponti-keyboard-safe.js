/* Sponti: Bildschirmtastatur darf nie Buttons verdecken.
   - blendet fixierte Leisten am unteren Rand (Buchungs-Dock, Cookie-Banner …) aus, solange getippt wird
   - passt Vollbild-Overlays/Modals an den sichtbaren Bereich über der Tastatur an
   - scrollt Eingabefeld + zugehörigen Button über die Tastatur */
(function () {
  'use strict';
  if (window.__spontiKeyboardSafe) return;
  window.__spontiKeyboardSafe = true;

  var root = document.documentElement;
  var vv = window.visualViewport;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var TEXT_TYPES = /^(text|email|tel|url|search|password|number|date|datetime-local|month|time|week)$/i;
  var open = false;
  var hidden = [];
  var overlay = null;
  var overlayStyle = '';
  var timer = 0;
  var pendingReveal = false;
  var lastH = 0;

  var css = document.createElement('style');
  css.textContent =
    'html.sponti-kb-open body{padding-bottom:var(--sponti-kb,0px)!important}' +
    '[data-sponti-kb-hidden]{visibility:hidden!important;pointer-events:none!important}' +
    'html.sponti-kb-open input,html.sponti-kb-open textarea,html.sponti-kb-open select{scroll-margin-bottom:96px}';
  (document.head || root).appendChild(css);

  function isEditable(el) {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') return TEXT_TYPES.test(el.type || 'text');
    return false;
  }

  function keyboardInset() {
    if (!vv) return 0;
    return Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  }

  function visibleBox() {
    if (!vv) return { top: 0, bottom: window.innerHeight };
    return { top: vv.offsetTop, bottom: vv.offsetTop + vv.height };
  }

  function setVars() {
    root.style.setProperty('--sponti-kb', keyboardInset() + 'px');
    root.style.setProperty('--sponti-vvh', Math.round(vv ? vv.height : window.innerHeight) + 'px');
  }

  function fixedAncestor(el) {
    for (var n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      var p = getComputedStyle(n).position;
      if (p === 'fixed') return n;
    }
    return null;
  }

  /* fixierte Elemente am unteren Rand verstecken, sofern sie das Feld nicht enthalten */
  function hideBottomBars(active) {
    var cands = Array.prototype.slice.call(document.body.children);
    Array.prototype.push.apply(cands, document.querySelectorAll('.mobile-booking-dock,.cookie-banner,[data-sponti-bottom-bar]'));
    var h = window.innerHeight;
    cands.forEach(function (el) {
      if (el.hasAttribute('data-sponti-kb-hidden') || el.contains(active)) return;
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed') return;
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      if (!r.height || r.height > h * 0.6) return;
      if (r.bottom < h - 40) return;
      el.setAttribute('data-sponti-kb-hidden', '');
      hidden.push(el);
    });
  }

  function restoreBottomBars() {
    hidden.forEach(function (el) { el.removeAttribute('data-sponti-kb-hidden'); });
    hidden = [];
  }

  /* Vollbild-Overlay (Modal) an sichtbaren Bereich anpassen */
  function fitOverlay(active) {
    var fx = fixedAncestor(active);
    if (fx && fx !== overlay) releaseOverlay();
    if (!fx) return;
    var r = fx.getBoundingClientRect();
    var big = r.height >= window.innerHeight * 0.7;
    if (!big) {
      /* kleine fixierte Box mit Feld (z. B. Bottom-Sheet): über die Tastatur heben */
      if (overlay !== fx) { overlay = fx; overlayStyle = fx.getAttribute('style') || ''; }
      var kb = keyboardInset();
      if (r.bottom > window.innerHeight - 40) fx.style.transform = kb ? 'translateY(' + -kb + 'px)' : '';
      return;
    }
    if (overlay !== fx) { overlay = fx; overlayStyle = fx.getAttribute('style') || ''; }
    var box = visibleBox();
    fx.style.setProperty('top', box.top + 'px', 'important');
    fx.style.setProperty('bottom', 'auto', 'important');
    fx.style.setProperty('height', (box.bottom - box.top) + 'px', 'important');
    fx.style.setProperty('max-height', (box.bottom - box.top) + 'px', 'important');
    fx.style.setProperty('overflow-y', 'auto', 'important');
    if (getComputedStyle(fx).display === 'flex') fx.style.setProperty('align-items', 'flex-start', 'important');
    /* Panel darf nicht höher als der sichtbare Bereich sein */
    var panel = null;
    for (var n = active; n && n !== fx; n = n.parentElement) if (n.parentElement === fx) panel = n;
    if (panel && panel.scrollHeight > (box.bottom - box.top)) {
      if (!panel.hasAttribute('data-sponti-kb-panel')) panel.setAttribute('data-sponti-kb-panel', panel.style.maxHeight || '');
      panel.style.maxHeight = 'none';
    }
  }

  function releaseOverlay() {
    if (!overlay) return;
    if (overlayStyle) overlay.setAttribute('style', overlayStyle); else overlay.removeAttribute('style');
    var p = overlay.querySelector('[data-sponti-kb-panel]');
    if (p) { p.style.maxHeight = p.getAttribute('data-sponti-kb-panel'); p.removeAttribute('data-sponti-kb-panel'); }
    overlay = null; overlayStyle = '';
  }

  /* zugehöriger Button: nächster Button nach dem Feld im selben Formular/Container */
  function companionButton(el) {
    var SEL = 'button,input[type=submit],input[type=button],.button,.booking-primary,a.btn';
    var stop = el.form || el.closest('[role=dialog],dialog,.modal');
    var n = el.parentElement;
    for (var depth = 0; n && n !== document.body && depth < 8; depth++, n = n.parentElement) {
      var btns = n.querySelectorAll(SEL);
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        if (b.hidden || b.closest('[hidden]') || !b.getClientRects().length) continue;
        if (!(el.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (/close|toggle|eye|password|reveal/i.test(String(b.className || '')) || /schlie(ss|ß)en|passwort/i.test(b.getAttribute('aria-label') || '')) continue;
        return b;
      }
      if (n === stop) break;
    }
    return null;
  }

  function scrollableAncestors(el) {
    var list = [];
    for (var n = el.parentElement; n && n !== document.body && n !== root; n = n.parentElement) {
      var oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) list.push(n);
    }
    return list;
  }

  function reveal(el) {
    var box = visibleBox();
    var margin = 14;
    var room = box.bottom - box.top - margin * 2;
    var er = el.getBoundingClientRect();
    var top = er.top, bottom = er.bottom;
    var btn = companionButton(el);
    if (btn) {
      var br = btn.getBoundingClientRect();
      if (br.bottom - top <= room) bottom = Math.max(bottom, br.bottom);
    }
    var need = 0;
    if (bottom > box.bottom - margin) need = bottom - (box.bottom - margin);
    if (top - need < box.top + margin) need = top - (box.top + margin);
    if (Math.abs(need) < 2) return;
    var scs = scrollableAncestors(el);
    for (var i = 0; i < scs.length && Math.abs(need) >= 2; i++) {
      var s = scs[i];
      var before = s.scrollTop;
      s.scrollTop = before + need;
      need -= (s.scrollTop - before);
    }
    if (Math.abs(need) >= 2) window.scrollBy(0, need);
  }

  function update(fromFocus) {
    if (fromFocus === true) pendingReveal = true;
    var active = document.activeElement;
    var kb = keyboardInset();
    var shouldOpen = isEditable(active) && (kb > 80 || coarse);
    setVars();
    if (shouldOpen) {
      if (!open) { open = true; root.classList.add('sponti-kb-open'); }
      hideBottomBars(active);
      fitOverlay(active);
      var h = vv ? vv.height : window.innerHeight;
      if (pendingReveal || Math.abs(h - lastH) > 40) reveal(active);
      lastH = h;
    } else if (open) {
      open = false;
      lastH = 0;
      root.classList.remove('sponti-kb-open');
      restoreBottomBars();
      releaseOverlay();
      setVars();
    }
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(update, delay == null ? 60 : delay);
  }

  document.addEventListener('focusin', function (e) {
    if (!isEditable(e.target)) return;
    schedule(30);
    pendingReveal = true;
    setTimeout(function () { pendingReveal = true; update(); pendingReveal = false; }, 380); /* nachdem die Tastatur ganz offen ist */
  }, true);
  document.addEventListener('focusout', function () { schedule(120); }, true);
  if (vv) {
    vv.addEventListener('resize', function () { schedule(40); });
    vv.addEventListener('scroll', function () { if (open && overlay) schedule(40); });
  }
  window.addEventListener('resize', function () { schedule(60); });
  setVars();
})();
