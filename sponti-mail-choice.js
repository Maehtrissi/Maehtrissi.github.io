/* E-Mail-Knöpfe in der Hilfe: mailto: macht am Computer nichts, wenn kein Mailprogramm
   eingerichtet ist. Darum dort eine Auswahl (Gmail, Outlook, Mailprogramm, Adresse kopieren).
   Auf dem Handy öffnet der Link wie gewohnt direkt die Mail-App. */
(() => {
  const isPhone = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  let dialog;

  const build = () => {
    dialog = document.createElement('dialog');
    dialog.className = 'mail-choice';
    dialog.setAttribute('aria-labelledby', 'mail-choice-title');
    dialog.innerHTML = `
      <button type="button" class="mail-choice-close" aria-label="Schliessen">×</button>
      <h2 id="mail-choice-title">Womit möchtest du schreiben?</h2>
      <div class="mail-choice-options">
        <a class="help-btn help-btn-outline" data-mail="gmail" target="_blank" rel="noopener noreferrer">Gmail</a>
        <a class="help-btn help-btn-outline" data-mail="outlook" target="_blank" rel="noopener noreferrer">Outlook.com</a>
        <a class="help-btn help-btn-outline" data-mail="app">Mailprogramm auf diesem Gerät</a>
      </div>
      <p>Oder schreib direkt an <strong data-mail-address></strong></p>
      <button type="button" class="help-btn help-btn-primary" data-mail-copy>Adresse kopieren</button>
      <p class="mail-choice-status" role="status"></p>`;
    document.body.append(dialog);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.closest('.mail-choice-close, [data-mail]')) dialog.close();
    });
    dialog.querySelector('[data-mail-copy]').addEventListener('click', async () => {
      const address = dialog.querySelector('[data-mail-address]');
      const status = dialog.querySelector('.mail-choice-status');
      try {
        await navigator.clipboard.writeText(address.textContent);
        status.textContent = 'Adresse kopiert.';
      } catch {
        window.getSelection().selectAllChildren(address);
        status.textContent = 'Adresse ist markiert. Kopiere sie mit Ctrl+C oder Cmd+C.';
      }
    });
  };

  const open = (href) => {
    if (!dialog) build();
    const url = new URL(href);
    const to = decodeURIComponent(url.pathname);
    const enc = encodeURIComponent;
    const subject = enc(url.searchParams.get('subject') || '');
    const body = enc(url.searchParams.get('body') || '');
    const option = (name) => dialog.querySelector(`[data-mail="${name}"]`);
    option('gmail').href = `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${subject}&body=${body}`;
    option('outlook').href = `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(to)}&subject=${subject}&body=${body}`;
    option('app').href = href;
    dialog.querySelector('[data-mail-address]').textContent = to;
    dialog.querySelector('.mail-choice-status').textContent = '';
    dialog.showModal();
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a.help-btn-primary[href^="mailto:"]');
    if (!link || isPhone() || typeof HTMLDialogElement === 'undefined') return;
    event.preventDefault();
    open(link.href);
  });
})();
