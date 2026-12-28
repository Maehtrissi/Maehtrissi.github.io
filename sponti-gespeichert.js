/*
 * Sponti – Bestätigung nach dem Speichern (Kundenkonto, Anbieterkonto, Favoriten)
 *
 * Zeigt unten im sichtbaren Bildschirm eine kurze Meldung, egal wie weit man
 * gescrollt hat. Zwei Wege:
 * 1. Automatisch: Meldet eines der Statusfelder (SOURCES) einen Erfolg,
 *    z. B. «Kurs aktualisiert.», erscheint derselbe Text auch als Meldung.
 * 2. Direkt: window.SpontiGespeichert('Zu deinen Favoriten hinzugefügt.')
 * Fehler zeigt weiterhin die Seite selbst (siehe sponti-form-errors.js).
 */
(()=>{
'use strict';
if(window.SpontiGespeichert)return;
const SOURCES='#account-status,[data-provider-status],[data-provider-extra-status],[data-gallery-message],[data-preferences-status],[data-marketing-status],[data-media-msg],[data-tariff-card-msg]';
const SUCCESS=/gespeichert|geändert|aktualisiert|veröffentlicht|aktiviert|gelöscht|entfernt|hochgeladen|bestätigt|hinterlegt/i;
const NO_SUCCESS=/(wird|werden) gespeichert|…$|fehlgeschlagen|konnte|abgebrochen|nicht (gespeichert|geklappt|bestätigt)/i;
const PARTLY=/^Mindestens ein Link wurde nicht gespeichert/;

const style=document.createElement('style');
style.textContent='.sponti-gespeichert{position:fixed;z-index:100000;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px) + var(--sponti-lift,0px));display:flex;align-items:flex-start;gap:12px;box-sizing:border-box;width:max-content;max-width:min(480px,calc(100vw - 32px));padding:14px 20px 14px 16px;border:2px solid #fff;border-radius:16px;background:#14533e;color:#fff;box-shadow:0 12px 32px rgba(15,40,31,.32);font:600 15px/1.45 "DM Sans",sans-serif;text-align:left;cursor:pointer;visibility:hidden;opacity:0;transform:translate(-50%,16px);transition:opacity .2s,transform .2s,visibility 0s .2s}'
+'.sponti-gespeichert.is-visible{visibility:visible;opacity:1;transform:translate(-50%,0);transition:opacity .2s,transform .2s}'
+'.sponti-gespeichert.is-partly{background:#7a3d12}'
+'.sponti-gespeichert svg{flex:0 0 22px;width:22px;height:22px}'
+'@media(prefers-reduced-motion:reduce){.sponti-gespeichert,.sponti-gespeichert.is-visible{transition:none;transform:translate(-50%,0)}}';
document.head.append(style);

const box=document.createElement('div');
box.className='sponti-gespeichert';
box.setAttribute('role','status');
box.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path></path></svg><span></span>';
const icon=box.querySelector('path'),label=box.querySelector('span');
let timer=null;
const hide=()=>box.classList.remove('is-visible');
box.addEventListener('click',hide);

// Über Bildschirmtastatur und fester Buchungsleiste am unteren Rand bleiben.
function lift(){
 const view=window.visualViewport;
 const keyboard=view&&view.scale===1?Math.max(0,window.innerHeight-view.height-view.offsetTop):0;
 const dock=document.querySelector('.mobile-booking-dock')?.getBoundingClientRect().height||0;
 box.style.setProperty('--sponti-lift',Math.round(Math.max(keyboard,dock))+'px');
}
window.visualViewport?.addEventListener('resize',lift);
window.visualViewport?.addEventListener('scroll',lift);

function show(text,partly=false){
 lift();
 label.textContent=text;
 icon.setAttribute('d',partly?'M12 7v6M12 16.5v.01':'m7.5 12.5 3 3 6-6.5');
 box.classList.toggle('is-partly',partly);
 box.classList.add('is-visible');
 clearTimeout(timer);
 timer=setTimeout(hide,Math.min(10000,3000+text.length*45));
}
window.SpontiGespeichert=text=>show(text);

// Beim Profil kann das Speichern klappen, obwohl ein einzelner Link ungültig war.
let partlyText='';
document.addEventListener('submit',()=>{partlyText='';},true);

new MutationObserver(list=>{
 const seen=new Set();
 for(const change of list){
  const node=change.target.nodeType===1?change.target:change.target.parentElement;
  const source=node?.closest(SOURCES);
  if(source)seen.add(source);
 }
 let success='';
 for(const source of seen){
  const text=source.textContent.trim();
  if(PARTLY.test(text))partlyText=text;
  else if(!source.classList.contains('is-error')&&SUCCESS.test(text)&&!NO_SUCCESS.test(text))success=text;
 }
 if(success)show(partlyText?success+' '+partlyText:success,!!partlyText);
}).observe(document.body,{childList:true,characterData:true,subtree:true});
document.body.append(box);
})();
