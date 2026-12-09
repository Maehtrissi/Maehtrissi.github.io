// Hilfe, wenn sich jemand mit einer E-Mail registriert, die schon ein Sponti-Konto hat.
// Supabase verschickt in diesem Fall keine Mail. Statt einer vagen Meldung zeigen wir
// klare Schritte mit Knöpfen: direkt anmelden oder einen Link für ein neues Passwort holen.
(function () {
  'use strict';
  var SUPABASE = 'https://ehifskiigrfpxeiruyxr.supabase.co';
  var KEY = 'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }

  // page: 'anbieter' | 'kunde'
  window.spontiExistingAccountHelp = function (email, page) {
    var provider = page === 'anbieter';
    var loginForm = document.querySelector(provider ? '[data-provider-form="login"]' : '[data-account-form="login"]');
    var tab = document.querySelector(provider ? '[data-provider-tab="login"],[data-provider-mode="login"]' : '[data-account-mode="login"]');
    if (tab) tab.click();
    if (!loginForm) return;
    var emailInput = loginForm.querySelector('input[name="email"]');
    if (emailInput && email) emailInput.value = email;

    var old = document.querySelector('.sponti-existing-help');
    if (old) old.remove();
    var box = el('div', 'margin:0 0 20px;padding:18px 20px;border:1px solid #d3e6b0;border-radius:16px;background:#f1f7e4;color:#19342d;line-height:1.55');
    box.className = 'sponti-existing-help';
    box.setAttribute('role', 'status');
    box.appendChild(el('strong', 'display:block;font-size:1.05em;margin-bottom:6px', 'Diese E-Mail-Adresse hat schon ein Sponti-Konto.'));
    box.appendChild(el('p', 'margin:0 0 10px', provider
      ? 'Du brauchst kein zweites Konto. Melde dich mit deinem bestehenden Konto an. Deine Anbieter-Angaben sind gespeichert: In diesem Browser werden sie nach dem Anmelden automatisch übermittelt, auf einem anderen Gerät sind sie vorausgefüllt und du klickst nur noch auf «Anfrage senden».'
      : 'Du brauchst kein neues Konto. So geht es weiter:'));
    var ol = el('ol', 'margin:0 0 12px;padding-left:20px');
    ol.appendChild(el('li', '', 'Gib unten dein bisheriges Passwort ein und klicke auf «Anmelden».'));
    ol.appendChild(el('li', '', 'Passwort vergessen? Klicke auf «Link für neues Passwort senden». Du bekommst sofort eine E-Mail (schau auch im Spam-Ordner).'));
    box.appendChild(ol);

    var row = el('div', 'display:flex;flex-wrap:wrap;gap:10px;align-items:center');
    var resetBtn = el('button', '', 'Link für neues Passwort senden');
    resetBtn.type = 'button';
    resetBtn.className = 'button account-secondary';
    var result = el('p', 'flex:1 1 100%;margin:6px 0 0;font-size:.95em');
    resetBtn.addEventListener('click', function () {
      resetBtn.disabled = true;
      result.textContent = 'Wird gesendet …';
      var redirect = new URL(provider ? '/anbieter.html' : '/profil.html', location.origin).href;
      fetch(SUPABASE + '/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect), {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: KEY },
        body: JSON.stringify({ email: email })
      }).then(function (r) {
        if (r.status === 429) result.textContent = 'Wir haben dir gerade schon einen Link geschickt. Bitte warte kurz und schau in dein Postfach (auch Spam).';
        else if (r.ok) result.textContent = 'Erledigt! Öffne die E-Mail «Dein neues Passwort für Sponti» und lege ein neues Passwort fest. Danach bist du automatisch angemeldet.';
        else result.textContent = 'Das hat nicht geklappt. Bitte versuche es in einer Minute nochmals oder schreib an info@sponti-switzerland.ch.';
      }).catch(function () {
        result.textContent = 'Keine Verbindung. Bitte versuche es nochmals.';
      }).then(function () { resetBtn.disabled = false; });
    });
    row.appendChild(resetBtn);
    row.appendChild(result);
    box.appendChild(row);

    loginForm.parentNode.insertBefore(box, loginForm);
    var pw = loginForm.querySelector('input[type="password"]');
    setTimeout(function () { (pw || box).focus(); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
  };
})();
