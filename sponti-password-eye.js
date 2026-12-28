/*
 * Sponti – Auge rechts im Passwortfeld: Passwort kurz anzeigen und wieder verbergen.
 * Gilt für alle Passwortfelder der Seite. Beim Absenden wird das Passwort wieder verborgen.
 */
(function () {
  'use strict';
  var SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="sponti-eye-slash" d="m4 4 16 16"/></svg>';
  var css = document.createElement('style');
  css.textContent = '.sponti-password{position:relative;display:block;width:100%}'
    + '.sponti-password>input{width:100%;padding-right:52px!important}'
    + '.sponti-password>input::-ms-reveal,.sponti-password>input::-ms-clear{display:none}'
    + 'button.sponti-password-eye{position:absolute;right:3px;bottom:3px;width:44px;height:var(--eye-h,42px);min-width:0;min-height:0;margin:0;padding:0;display:grid;place-items:center;background:none;border:0;border-radius:10px;box-shadow:none;color:#56665e;cursor:pointer}'
    + 'button.sponti-password-eye:hover{color:#19342d;background:none;transform:none}'
    + 'button.sponti-password-eye:focus-visible{outline:2px solid #db641f;outline-offset:-2px}'
    + '.sponti-password-eye[aria-pressed="false"] .sponti-eye-slash{display:none}';
  document.head.appendChild(css);

  function set(input, button, visible) {
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(visible));
    button.title = visible ? 'Passwort verbergen' : 'Passwort anzeigen';
  }

  function enhance(input) {
    var wrap = document.createElement('span');
    wrap.className = 'sponti-password';
    input.before(wrap);
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'sponti-password-eye';
    button.setAttribute('aria-label', 'Passwort anzeigen');
    button.innerHTML = SVG;
    wrap.append(input, button);
    input.autocapitalize = 'none';
    input.spellcheck = false;
    set(input, button, false);
    button.addEventListener('click', function (event) {
      event.preventDefault();
      set(input, button, input.type === 'password');
    });
    var hide = function () { set(input, button, false); };
    if (input.form) {
      input.form.addEventListener('submit', hide, true);
      input.form.addEventListener('reset', hide);
    }
  }

  document.querySelectorAll('input[type="password"]').forEach(enhance);
})();
