// Baut die Passwort-Mail für Supabase Auth aus dem gemeinsamen Sponti-Mail-Design.
// Aufruf (Node 22.18+): node tools/build-passwort-mail.mjs
import {writeFileSync} from 'node:fs';
import {layout, p, small, button, buttons, callout, esc} from '../supabase/functions/_shared/sponti-mail.ts';

const URL = '{{ .ConfirmationURL }}';
const body = [
  p('Hallo'),
  p('Für dein Sponti-Konto <strong>{{ .Email }}</strong> wurde ein neues Passwort angefordert. Klicke auf den Knopf und wähle dein neues Passwort:'),
  buttons(button(URL, 'Neues Passwort festlegen')),
  callout('Der Link funktioniert nur einmal und nur für kurze Zeit. Ist er abgelaufen, fordere auf der Anmeldeseite einfach einen neuen an.', {title: 'Gut zu wissen'}),
  small('<strong>Das warst nicht du?</strong> Dann ignoriere diese E-Mail. Dein Passwort bleibt unverändert.'),
  small(`Der Knopf funktioniert nicht? Kopiere diesen Link in deinen Browser:<br><a href="${URL}" style="color:#155047;word-break:break-all">${esc(URL)}</a>`),
].join('');

writeFileSync(new globalThis.URL('../docs/email-vorlagen/supabase-passwort-zuruecksetzen.html', import.meta.url),
  layout(body, {
    title: 'Dein neues Passwort',
    intro: 'Ein Klick, und du bist gleich wieder dabei.',
    preheader: 'Lege jetzt dein neues Passwort für Sponti fest.',
  }) + '\n');
