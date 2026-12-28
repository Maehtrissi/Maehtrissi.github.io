/*
 * Sponti – Zwei-Faktor-Code vor dem Ändern des Passworts.
 *
 * Konten mit Zwei-Faktor-Anmeldung (z. B. Mitarbeitende im CRM) dürfen ihr Passwort nur
 * ändern, wenn die Sitzung mit dem 6-stelligen Code bestätigt ist. Fehlt das, zeigt
 * spontiConfirmMfa() im Formular ein Code-Feld und bricht mit einem Hinweis ab.
 * Beim nächsten Absenden wird der Code geprüft und das Speichern läuft weiter.
 * Für alle anderen Konten passiert nichts.
 */
(function () {
  'use strict';
  var HINT = 'Dein Konto ist mit einem Zwei-Faktor-Code geschützt. Gib unten den 6-stelligen Code aus deiner Authenticator-App ein und speichere nochmals.';

  function codeField(form) {
    var input = form.querySelector('[name="mfa_code"]');
    if (input) return input;
    var label = document.createElement('label');
    label.dataset.mfaField = '';
    label.append('6-stelliger Code');
    input = document.createElement('input');
    input.name = 'mfa_code';
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'one-time-code';
    input.maxLength = 7;
    input.required = true;
    input.placeholder = '123456';
    var help = document.createElement('small');
    help.id = 'sponti-mfa-help';
    help.style.cssText = 'display:block;margin-top:6px;font-weight:400;line-height:1.5;color:#56665e';
    help.textContent = 'Aus deiner Authenticator-App, derselbe Code wie beim Anmelden im CRM.';
    input.setAttribute('aria-describedby', help.id);
    label.append(input, help);
    var button = form.querySelector('button[type="submit"], button:not([type="button"])');
    button.parentNode.insertBefore(label, button);
    return input;
  }

  window.spontiConfirmMfa = async function (client, form) {
    var level = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level.error) throw level.error;
    if (level.data.nextLevel !== 'aal2' || level.data.currentLevel === 'aal2') return;

    var existing = form.querySelector('[name="mfa_code"]');
    var code = existing ? existing.value.replace(/\s/g, '') : '';
    if (!/^\d{6}$/.test(code)) {
      var input = codeField(form);
      setTimeout(function () { input.focus(); input.scrollIntoView({behavior: 'smooth', block: 'center'}); }, 80);
      throw new Error(existing ? 'Bitte gib den 6-stelligen Code aus deiner Authenticator-App ein.' : HINT);
    }

    var factors = await client.auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    var factor = factors.data.totp[0];
    if (!factor) throw new Error('Für dieses Konto ist keine Authenticator-App hinterlegt. Bitte kontaktiere Sponti.');
    var result = await client.auth.mfa.challengeAndVerify({factorId: factor.id, code: code});
    if (result.error) {
      existing.value = '';
      existing.focus();
      throw new Error(/invalid|expired/i.test(result.error.message)
        ? 'Der Code stimmt nicht oder ist abgelaufen. Bitte gib den aktuellen Code ein.'
        : result.error.message);
    }
    existing.closest('label').remove();
  };
})();
