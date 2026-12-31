/*
 * Sponti – verständliche Fehlermeldungen auf der ganzen Website.
 *
 * 1. Formularprüfung: Statt der knappen (oft englischen) Browser-Blase erscheint
 *    direkt unter dem betroffenen Feld ein klarer deutscher Hinweis,
 *    z. B. «Bitte akzeptiere die AGB, um fortzufahren.» oder
 *    «Bitte gib dein Passwort ein.». Alle fehlenden Felder werden markiert,
 *    das erste wird angesprungen. Der Hinweis verschwindet, sobald das Feld stimmt.
 * 2. Technische Server-Meldungen (Supabase, Netzwerk, Datenbank) werden in
 *    verständliches Deutsch übersetzt – auch dort, wo Skripte die Rohmeldung anzeigen.
 * 3. Fehlermeldungen, die ausserhalb des sichtbaren Bereichs erscheinen
 *    (z. B. oben auf der Seite), werden ins Blickfeld gescrollt.
 */
(function(){
'use strict';
if(window.SpontiErrors)return;

/* ---------- Übersetzung technischer Meldungen ---------- */
const RULES=[
 [/Invalid login credentials|invalid_credentials|invalid email or password/i,()=> 'E-Mail-Adresse oder Passwort ist falsch. Prüfe deine Eingabe oder nutze «Passwort vergessen».'],
 [/Email not confirmed|email_not_confirmed/i,()=> 'Deine E-Mail-Adresse ist noch nicht bestätigt. Öffne den Bestätigungslink in deinem Postfach (auch im Spam-Ordner).'],
 [/User already registered|already been registered|user_already_exists|email_exists|email address .*already/i,()=> 'Für diese E-Mail-Adresse besteht bereits ein Konto. Bitte melde dich an oder nutze «Passwort vergessen».'],
 [/Password should be at least (\d+)/i,m=> 'Dein Passwort ist zu kurz. Es muss mindestens '+m[1]+' Zeichen lang sein.'],
 [/weak[_ ]password|Password is known to be weak|pwned|Password should contain/i,()=> 'Dieses Passwort ist zu unsicher. Bitte wähle ein längeres Passwort mit Buchstaben, Zahlen und Sonderzeichen.'],
 [/New password should be different|same_password/i,()=> 'Das neue Passwort muss sich von deinem bisherigen Passwort unterscheiden.'],
 [/Signup requires a valid password|missing email or phone|Anonymous sign-ins are disabled/i,()=> 'Bitte gib deine E-Mail-Adresse und ein Passwort ein.'],
 [/Unable to validate email address|email_address_invalid|Email address .* is invalid|invalid format/i,()=> 'Diese E-Mail-Adresse ist ungültig. Bitte prüfe die Schreibweise (z. B. name@beispiel.ch).'],
 [/you can only request this after (\d+) seconds?/i,m=> 'Aus Sicherheitsgründen kannst du das erst in '+m[1]+' Sekunden erneut anfordern.'],
 [/AAL2 session is required|insufficient_aal/i,()=> 'Dein Konto ist mit einem Zwei-Faktor-Code geschützt. Bitte bestätige zuerst den 6-stelligen Code aus deiner Authenticator-App.'],
 [/rate limit|too many requests|over_email_send_rate_limit|over_request_rate_limit/i,()=> 'Zu viele Versuche in kurzer Zeit. Bitte warte einige Minuten und versuche es dann erneut.'],
 [/captcha|turnstile/i,()=> 'Die Sicherheitsprüfung ist fehlgeschlagen oder abgelaufen. Bitte bestätige sie erneut.'],
 [/Email link is invalid or has expired|otp_expired|token has expired|invalid.*(token|link)|flow_state/i,()=> 'Dieser Link ist ungültig oder abgelaufen. Bitte fordere einen neuen an.'],
 [/Auth session missing|JWT expired|session.*(expired|not found)|refresh[_ ]token|not authenticated|session_not_found/i,()=> 'Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.'],
 [/Error sending .*email|Email service unavailable|Mail service not available|smtp|email queue problem/i,()=> 'Die E-Mail konnte gerade nicht versendet werden. Bitte versuche es später erneut oder kontaktiere Sponti.'],
 [/signal timed out|TimeoutError|timed? ?out|aborted due to timeout/i,()=> 'Der Server antwortet gerade nicht. Bitte versuche es in einem Moment erneut.'],
 [/Failed to fetch|NetworkError|Load failed|network request failed|FetchError|Failed to send a request/i,()=> 'Keine Verbindung zum Server. Prüfe deine Internetverbindung und versuche es erneut.'],
 [/^(Method not allowed|Request too large|Forbidden origin)$/i,()=> 'Die Anfrage konnte nicht verarbeitet werden. Bitte lade die Seite neu und versuche es erneut.'],
 [/row-level security|permission denied|not allowed|Unauthorized|Forbidden|insufficient_privilege/i,()=> 'Dafür fehlt die Berechtigung. Bitte melde dich erneut an. Besteht das Problem weiter, kontaktiere Sponti.'],
 [/duplicate key|unique constraint/i,()=> 'Dieser Eintrag existiert bereits.'],
 [/violates (check|not-null|foreign key) constraint|invalid input syntax|value too long|out of range/i,()=> 'Einige Angaben sind ungültig oder unvollständig. Bitte prüfe deine Eingaben.'],
 [/Edge Function returned a non-2xx|Internal Server Error|Request failed with status|unexpected_failure|Database error/i,()=> 'Auf unserer Seite ist ein technischer Fehler aufgetreten. Bitte versuche es später erneut oder kontaktiere Sponti.'],
 [/^Bitte alle Buchungsangaben und die AGB prüfen\.?$/,()=> 'Bitte prüfe deine Angaben (Name, E-Mail, Telefon, Anzahl Plätze) und bestätige die AGB.']
];
function text(error,fallback){
 const raw=typeof error==='string'?error:(error&&(error.message||error.error_description||error.error||error.msg))||'';
 const status=error&&typeof error==='object'?error.status:undefined;
 if(status===429)return RULES.find(r=>r[0].test('rate limit'))[1]([]);
 for(const [re,fn] of RULES){const m=String(raw).match(re);if(m)return fn(m);}
 return raw||fallback||'Das hat gerade nicht geklappt. Bitte versuche es erneut.';
}
// Nur übersetzen, wenn die Meldung erkennbar technisch/englisch ist.
function translateIfTechnical(raw){
 const value=String(raw||'').trim();
 if(!value)return null;
 for(const [re,fn] of RULES){const m=value.match(re);if(m){const out=fn(m);return out!==value?out:null;}}
 return null;
}

/* ---------- Feldprüfung ---------- */
const css=document.createElement('style');
css.textContent='p.sponti-field-error,.sponti-field-error{display:flex;align-items:flex-start;gap:7px;margin:-2px 0 12px;color:#b42318!important;font-size:14px;font-weight:600;line-height:1.4;text-align:left}'
+'.sponti-field-error span{color:inherit!important}'
+'.sponti-field-error svg{flex:0 0 16px;width:16px;height:16px;margin-top:2px}'
+'input.sponti-invalid,select.sponti-invalid,textarea.sponti-invalid{border-color:#d92d20!important;box-shadow:0 0 0 3px rgba(217,45,32,.14)!important}'
+'label.sponti-invalid-card,.sponti-invalid-card{border-color:#d92d20!important;box-shadow:0 0 0 3px rgba(217,45,32,.12)!important;border-radius:12px}'
+'input[type="checkbox"].sponti-invalid,input[type="radio"].sponti-invalid{outline:2px solid #d92d20;outline-offset:2px}';
document.head.appendChild(css);
const ICON='<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 5.5v5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.2" r="1.2" fill="currentColor"/></svg>';

function labelOf(field){
 let label=field.labels&&field.labels[0];
 if(!label&&field.id)label=document.querySelector('label[for="'+CSS.escape(field.id)+'"]');
 let name='';
 if(label){
  const copy=label.cloneNode(true);
  copy.querySelectorAll('input,select,textarea,small,.sponti-field-error,[class*="help"],[aria-hidden="true"]').forEach(n=>n.remove());
  name=copy.textContent;
 }
 if(!name)name=field.getAttribute('aria-label')||field.placeholder||'';
 return name.replace(/\s+/g,' ').replace(/\(optional\)|\*/gi,'').replace(/[:\s]+$/,'').trim();
}
function isTermsBox(field){
 const key=(field.name+' '+field.id).toLowerCase();
 return /terms|agb/.test(key)||/\bAGB\b|Geschäftsbedingungen/i.test(field.closest('label')?.textContent||'');
}
function messageFor(field){
 const v=field.validity,type=(field.type||'').toLowerCase(),name=labelOf(field),q=name?'«'+name+'»':'dieses Feld';
 const key=(field.name+' '+(field.autocomplete||'')).toLowerCase();
 if(v.customError&&field.validationMessage)return field.validationMessage;
 if(v.valueMissing){
  if(type==='checkbox'){
   if(/media|bild|foto|logo/.test(key))return 'Bitte bestätige die Nutzung deiner freigegebenen Inhalte (Name, Logo, Bilder). Das ist ein Pflichtfeld.';
   if(isTermsBox(field))return 'Bitte akzeptiere die AGB, um fortzufahren. Setze dazu das Häkchen.';
   return 'Bitte bestätige dieses Pflichtfeld mit einem Häkchen.';
  }
  if(type==='radio')return 'Bitte wähle eine der Optionen aus.';
  if(type==='password'){
   if(/confirm|repeat|wiederhol/.test(key+name.toLowerCase()))return 'Bitte wiederhole dein Passwort.';
   if(/new-password/.test(key)){const min=field.minLength>0?' (mindestens '+field.minLength+' Zeichen)':'';return 'Bitte wähle ein Passwort'+min+'.';}
   return 'Bitte gib dein Passwort ein.';
  }
  if(type==='email')return 'Bitte gib deine E-Mail-Adresse ein.';
  if(type==='tel')return 'Bitte gib deine Telefonnummer ein.';
  if(field.tagName==='SELECT')return name?'Bitte wähle bei '+q+' eine Option aus.':'Bitte wähle eine Option aus.';
  if(/^first_name|given-name/.test(key))return 'Bitte gib deinen Vornamen ein.';
  if(/^last_name|family-name/.test(key))return 'Bitte gib deinen Nachnamen ein.';
  return name?'Bitte fülle '+q+' aus.':'Bitte fülle dieses Pflichtfeld aus.';
 }
 if(v.typeMismatch){
  if(type==='email')return 'Diese E-Mail-Adresse ist unvollständig oder ungültig. Beispiel: name@beispiel.ch';
  if(type==='url')return 'Bitte gib eine vollständige Webadresse ein, z. B. https://www.beispiel.ch';
  return 'Bitte prüfe das Format von '+q+'.';
 }
 if(v.tooShort){
  const now=field.value.length,min=field.minLength;
  if(type==='password')return 'Dein Passwort ist zu kurz: mindestens '+min+' Zeichen, aktuell '+now+'.';
  return 'Bitte gib bei '+q+' mindestens '+min+' Zeichen ein (aktuell '+now+').';
 }
 if(v.tooLong)return 'Bitte gib bei '+q+' höchstens '+field.maxLength+' Zeichen ein.';
 if(v.patternMismatch)return field.title?field.title:'Bitte prüfe das Format von '+q+'.';
 if(v.rangeUnderflow)return 'Bitte gib bei '+q+' einen Wert ab '+field.min+' ein.';
 if(v.rangeOverflow)return 'Bitte gib bei '+q+' einen Wert bis '+field.max+' ein.';
 if(v.stepMismatch)return 'Bitte gib bei '+q+' einen gültigen Wert ein.';
 if(v.badInput)return type==='number'?'Bitte gib bei '+q+' eine Zahl ein.':'Bitte prüfe die Eingabe bei '+q+'.';
 return field.validationMessage||'Bitte prüfe diese Angabe.';
}
// Felder, die bereits eine eigene Fehleranzeige haben (z. B. AGB im Buchungsablauf).
function hasOwnErrorUi(field){
 const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
 return ids.some(id=>/error/i.test(id))||field.hasAttribute('data-own-error');
}
function anchorOf(field){
 if(field.type==='radio'){return field.closest('fieldset')||field.closest('label')||field;}
 return field.closest('label')||field;
}
const errors=new WeakMap();
function show(field,text){
 let box=errors.get(field);
 if(!box||!box.isConnected){
  box=document.createElement('p');
  box.className='sponti-field-error';
  box.id='sponti-err-'+Math.random().toString(36).slice(2,9);
  box.setAttribute('aria-live','polite');
  anchorOf(field).insertAdjacentElement('afterend',box);
  errors.set(field,box);
  const d=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
  if(!d.includes(box.id))field.setAttribute('aria-describedby',d.concat(box.id).join(' '));
 }
 box.innerHTML=ICON+'<span></span>';
 box.lastChild.textContent=text;
 field.classList.add('sponti-invalid');
 field.setAttribute('aria-invalid','true');
 const card=field.type==='checkbox'?field.closest('label'):null;
 if(card)card.classList.add('sponti-invalid-card');
}
function clear(field){
 const box=errors.get(field);
 if(box){
  const d=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!==box.id);
  d.length?field.setAttribute('aria-describedby',d.join(' ')):field.removeAttribute('aria-describedby');
  box.remove();errors.delete(field);
 }
 if(field.classList.contains('sponti-invalid')){field.classList.remove('sponti-invalid');field.removeAttribute('aria-invalid');}
 field.closest('label')?.classList.remove('sponti-invalid-card');
 if(field.type==='radio'&&field.name&&field.form){
  [...field.form.querySelectorAll('input[type="radio"]')].filter(r=>r.name===field.name&&r!==field).forEach(r=>{if(errors.has(r))clear(r);});
 }
}
let focusTaken=false;
document.addEventListener('invalid',event=>{
 const field=event.target;
 if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement))return;
 if(hasOwnErrorUi(field))return;
 // Bei Radiogruppen nur einmal anzeigen.
 if(field.type==='radio'&&field.form&&field.name){
  const first=[...field.form.querySelectorAll('input[type="radio"]')].find(r=>r.name===field.name);
  if(first&&first!==field){event.preventDefault();return;}
 }
 event.preventDefault(); // knappe Browser-Blase durch eigenen Hinweis ersetzen
 show(field,messageFor(field));
 if(!focusTaken){
  focusTaken=true;
  setTimeout(()=>{focusTaken=false;},0);
  const visible=field.offsetParent!==null||field.getClientRects().length>0;
  if(visible){
   try{field.focus({preventScroll:true});}catch{}
   (anchorOf(field)).scrollIntoView({behavior:'smooth',block:'center'});
  }
 }
},true);
function recheck(event){
 const field=event.target;
 if(!field||!errors.has(field))return;
 // Erst nach den Prüfungen der Seite (z. B. Passwortvergleich) auswerten.
 setTimeout(()=>{if(!errors.has(field))return;if(field.validity.valid)clear(field);else show(field,messageFor(field));},0);
}
document.addEventListener('input',recheck,true);
document.addEventListener('change',recheck,true);
// Vor dem Absenden veraltete Hinweise entfernen (z. B. nach automatischem Ausfüllen).
document.addEventListener('submit',event=>{
 const form=event.target;
 if(form&&form.querySelectorAll)form.querySelectorAll('.sponti-invalid').forEach(field=>{if(field.validity.valid)clear(field);});
},true);
document.addEventListener('reset',event=>{
 const form=event.target;
 if(form&&form.querySelectorAll)form.querySelectorAll('.sponti-invalid').forEach(clear);
},true);

/* ---------- Rohe Server-Meldungen übersetzen & sichtbar machen ---------- */
const MESSAGE_SCOPE='[role="alert"],[role="status"],[aria-live],.is-error,[data-partner-error],[class*="error"],[class*="notice"],[class*="status"],[class*="msg"],.booking-note';
let applying=false;
function polish(el){
 if(!el||el.nodeType!==1||applying)return;
 if(el.closest('.sponti-field-error'))return;
 if(!el.matches(MESSAGE_SCOPE))return;
 if(el.children.length===0){
  const better=translateIfTechnical(el.textContent);
  if(better){applying=true;el.textContent=better;applying=false;}
 }
 const isError=el.classList.contains('is-error')||el.getAttribute('role')==='alert'||el.hasAttribute('data-partner-error');
 // Hinter einem offenen Fenster nicht scrollen, sonst steht die Seite nach dem Schliessen woanders.
 const dialog=document.querySelector('dialog[open]');
 if(isError&&!el.hidden&&el.textContent.trim()&&(!dialog||dialog.contains(el))){
  requestAnimationFrame(()=>{
   const r=el.getBoundingClientRect();
   if(r.height&&(r.bottom<0||r.top>window.innerHeight))el.scrollIntoView({behavior:'smooth',block:'center'});
  });
 }
}
const observer=new MutationObserver(list=>{
 if(applying)return;
 const seen=new Set();
 for(const m of list){
  const el=m.type==='characterData'?m.target.parentElement:m.target;
  if(el&&!seen.has(el)){seen.add(el);polish(el);}
 }
});
function start(){
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
}
document.body?start():document.addEventListener('DOMContentLoaded',start,{once:true});

window.SpontiErrors={text,translate:translateIfTechnical,showFieldError:show,clearFieldError:clear};
})();
