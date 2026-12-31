import {layout,p,hello,button,buttons,list,heading,callout,esc,toText} from './sponti-mail.ts';

// Willkommensmails im einheitlichen Sponti-Design (ersetzt die Resend-Vorlagen
// sponti-customer-welcome und sponti-provider-welcome).
// Kundenmail bewusst kurz: kein Kopfbereich, ein Satz, ein Knopf.
export function welcomeMail(kind:'customer'|'provider',name=''){
 const provider=kind==='provider';
 if(provider){
  const company=String(name||'').trim();
  const subject='Willkommen bei Sponti – deine E-Mail ist bestätigt';
  const html=layout(
   hello('')+
   p(`Deine E-Mail-Adresse ist bestätigt. Schön, dass ${company?`<strong>${esc(company)}</strong>`:'du'} bei Sponti dabei sein möchtest!`)+
   heading('So geht es weiter')+
   list([
    '<strong>Profil vorbereiten:</strong> Melde dich im Anbieterkonto an und ergänze Beschreibung, Bilder und Standort.',
    '<strong>Kurse und Workshops als Entwurf anlegen:</strong> Du kannst schon jetzt Termine erfassen – sie bleiben unsichtbar, bis du live bist.',
    '<strong>Wir prüfen deine Angaben</strong> und melden uns persönlich bei dir, um die Zusammenarbeit zu besprechen.',
    '<strong>Stripe einrichten:</strong> Danach erhältst du von uns den Link, damit Zahlungen direkt auf dein Konto fliessen.'
   ])+
   callout('Die ersten zwei Monate sind kostenlos – du bezahlst nur eine Provision pro Buchung.',{tone:'info',title:'Gratis starten'})+
   buttons(button('https://www.sponti-switzerland.ch/anbieter','Zum Anbieterkonto')),
   {eyebrow:'Willkommen',title:'Schön, dass du dabei bist',intro:'Dein Anbieterkonto ist bereit. Hier erfährst du, wie es weitergeht.',preheader:'Deine E-Mail ist bestätigt – so geht es weiter.',audience:'anbieter'});
  return {subject,html,text:toText(html)};
 }
 const first=String(name||'').trim().split(/\s+/)[0]||'';
 const subject='Willkommen bei Sponti!';
 const html=layout(
  hello(first)+
  p('Dein Sponti-Konto ist bereit. Schau gleich, welche Kurse und Workshops heute noch frei sind.')+
  buttons(button('https://www.sponti-switzerland.ch/kurse','Kurse entdecken')),
  {preheader:'Dein Sponti-Konto ist bereit.'});
 return {subject,html,text:toText(html)};
}
