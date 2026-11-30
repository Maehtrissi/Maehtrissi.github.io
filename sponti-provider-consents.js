(function(){
'use strict';
// Anbieterkonto: Zustimmungen (AGB-Status, freiwillige Zustimmung zur Werbenutzung).
// Solange die Werbenutzung nicht entschieden ist, erscheint oben im Board ein Hinweis (wie bei Stripe).
const card=document.getElementById('sponti-consents-card');
const banner=document.getElementById('sponti-media-banner');
if(!card&&!banner)return;
const AGB_LABEL='29. November 2026';
let client=null,busy=false,current=null;
const fmt=v=>v?new Date(v).toLocaleDateString('de-CH',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Zurich'}):'';
// Nicht entschieden: noch nie gespeichert (ältere Konten haben teils «false» ohne Datum)
const undecided=r=>r.media_consent===null||r.media_consent===undefined||(r.media_consent===false&&!r.media_consent_at);
const WHAT='deine hochgeladenen Bilder, dein Logo, deinen Namen und deine Kursbeschreibungen auch für Werbung ausserhalb der Plattform verwenden, zum Beispiel auf Instagram, im Newsletter oder in der WhatsApp-Community';

const style=document.createElement('style');
style.textContent='#sponti-consents-card .consent-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 20px;padding:16px 0;border-top:1px solid #e6ece3}'
+'#sponti-consents-card .consent-row:first-of-type{border-top:0}'
+'#sponti-consents-card .consent-text{flex:1 1 320px;min-width:0}'
+'#sponti-consents-card .consent-text strong{display:block;color:#193e34;font-size:15px;margin-bottom:4px}'
+'#sponti-consents-card .consent-text p{margin:0;color:#56665e;font-size:14px;line-height:1.55}'
+'.consent-state{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;white-space:nowrap}'
+'.consent-state.ok{background:#e4efdf;color:#1d5a3f}.consent-state.warn{background:#fdebd9;color:#8a4316}.consent-state.off{background:#eef0ec;color:#56665e}'
+'#sponti-consents-card .consent-actions,.sponti-media-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
+'#sponti-consents-card .consent-msg{flex-basis:100%;margin:0;font-size:13px;color:#56665e}'
+'#sponti-media-banner .sponti-media-actions{flex:0 0 auto}#sponti-media-banner .sponti-media-actions .button{min-height:42px}'
+'@media(max-width:700px){#sponti-media-banner .sponti-media-actions{width:100%}#sponti-media-banner .sponti-media-actions .button{flex:1}}';
document.head.appendChild(style);

if(card)card.innerHTML='<div class="account-card-heading"><div><h2>Zustimmungen.</h2><p>Hier siehst du, welchen Bedingungen du zugestimmt hast, und kannst deine Zustimmung zur Werbenutzung jederzeit ändern.</p></div></div>'
+'<div class="consent-row"><div class="consent-text"><strong>AGB von Sponti</strong><p data-agb-text>Wird geladen …</p></div><span class="consent-state off" data-agb-state>–</span></div>'
+'<div class="consent-row"><div class="consent-text"><strong>Bilder &amp; Texte für Werbung</strong><p>Freiwillig: Sponti darf '+WHAT+'. Inhalte von deiner Website oder deinen Social-Media-Kanälen verwenden wir nur nach Rückfrage. Auf der Plattform selbst werden deine Angebote immer angezeigt. Details in den <a href="/agb#ziffer-8" target="_blank" rel="noopener noreferrer">AGB, Ziffer 8.1</a>.</p><p data-media-text style="margin-top:6px"></p></div>'
+'<div class="consent-actions"><span class="consent-state off" data-media-state>–</span><button type="button" class="button button-primary" data-media-yes hidden>Zustimmen</button><button type="button" class="button account-secondary" data-media-no hidden>Ablehnen</button></div><p class="consent-msg" data-media-msg role="status"></p></div>';

if(banner){
 banner.innerHTML='<div><strong>Noch offen: Bilder &amp; Texte für Werbung</strong><p>Dürfen wir '+WHAT+'? Das ist freiwillig und jederzeit widerrufbar. <button class="sponti-stripe-link" type="button" data-media-more>Mehr dazu</button></p><p class="sponti-stripe-note" data-media-banner-msg role="status" hidden></p></div><div class="sponti-media-actions"><button type="button" class="button button-primary" data-media-yes>Ja, gerne</button><button type="button" class="button account-secondary" data-media-no>Nein, danke</button></div>';
 banner.querySelector('[data-media-more]').addEventListener('click',()=>{const tab=document.querySelector('[data-board-tab="security"]');if(tab)tab.click();setTimeout(()=>card&&card.scrollIntoView({behavior:'smooth',block:'start'}),120);});
}

const q=s=>card?card.querySelector(s):null;
function render(){
  const r=current||{};
  const open=undecided(r);
  if(banner)banner.hidden=!open;
  if(!card)return;
  const agbOk=r.agb_version===r.current_agb;
  q('[data-agb-text]').textContent=agbOk?'Du hast die aktuelle Fassung vom '+AGB_LABEL+' am '+fmt(r.agb_accepted_at)+' akzeptiert.':r.agb_version?'Du hast eine ältere Fassung akzeptiert. Bitte bestätige oben im Board die aktuelle Fassung vom '+AGB_LABEL+'.':'Noch keine Zustimmung gespeichert. Bitte bestätige oben im Board die aktuelle Fassung vom '+AGB_LABEL+'.';
  const agbState=q('[data-agb-state]');agbState.className='consent-state '+(agbOk?'ok':'warn');agbState.textContent=agbOk?'Akzeptiert':'Offen';
  const ms=q('[data-media-state]');
  ms.className='consent-state '+(open?'warn':r.media_consent?'ok':'off');
  ms.textContent=open?'Noch offen':r.media_consent?'Zugestimmt':'Abgelehnt';
  q('[data-media-text]').textContent=open?'Du hast noch nicht entschieden.':r.media_consent?'Zugestimmt am '+fmt(r.media_consent_at)+'.':'Abgelehnt bzw. widerrufen am '+fmt(r.media_consent_at)+'. Sponti verwendet deine Inhalte nur auf der Plattform selbst.';
  q('[data-media-yes]').hidden=!open&&r.media_consent===true;
  const no=q('[data-media-no]');no.hidden=!open&&r.media_consent===false;no.textContent=open?'Ablehnen':'Zustimmung widerrufen';
}
async function load(){
  if(!client)return;
  const {data:{user}}=await client.auth.getUser();
  if(!user){if(card)card.hidden=true;if(banner)banner.hidden=true;return}
  const {data,error}=await client.rpc('sponti_provider_consent_status');
  const row=Array.isArray(data)?data[0]:data;
  if(error||!row){if(card)card.hidden=true;if(banner)banner.hidden=true;return}
  current=row;if(card)card.hidden=false;render();
}
async function set(value,source){
  if(busy||!client)return;
  if(!value&&current&&current.media_consent===true&&!window.confirm('Zustimmung zur Werbenutzung widerrufen? Sponti verwendet deine Inhalte dann nicht mehr für Werbung. Bereits veröffentlichte Beiträge werden nicht gelöscht.'))return;
  busy=true;
  const msg=source==='banner'?banner.querySelector('[data-media-banner-msg]'):q('[data-media-msg]');
  if(msg){msg.hidden=false;msg.textContent='Wird gespeichert …';}
  document.querySelectorAll('[data-media-yes],[data-media-no]').forEach(b=>b.disabled=true);
  try{
    const {data,error}=await client.rpc('sponti_provider_set_media_consent',{p_consent:value});
    if(error)throw error;
    current={...current,media_consent:value,media_consent_at:data};render();
    const cm=q('[data-media-msg]');if(cm)cm.textContent=value?'Danke! Deine Zustimmung ist gespeichert.':'Gespeichert: Sponti verwendet deine Inhalte nicht für Werbung.';
  }catch(e){if(msg)msg.textContent='Speichern hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';}
  finally{busy=false;document.querySelectorAll('[data-media-yes],[data-media-no]').forEach(b=>b.disabled=false);}
}
document.querySelectorAll('#sponti-consents-card [data-media-yes],#sponti-media-banner [data-media-yes]').forEach(b=>b.addEventListener('click',()=>set(true,b.closest('#sponti-media-banner')?'banner':'card')));
document.querySelectorAll('#sponti-consents-card [data-media-no],#sponti-media-banner [data-media-no]').forEach(b=>b.addEventListener('click',()=>set(false,b.closest('#sponti-media-banner')?'banner':'card')));
document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('[data-agb-submit]'))setTimeout(load,1500)});
function init(){client=window.SpontiProviderSupabase;if(!client)return;client.auth.onAuthStateChange(()=>{setTimeout(load,0)});load()}
if(window.SpontiProviderSupabase)init();else window.addEventListener('sponti-provider-client-ready',init,{once:true});
})();
