(function(){
'use strict';
// Anbieterkonto → Kontodaten: Zustimmungen (AGB-Status, Medien-Zustimmung erteilen/widerrufen).
const card=document.getElementById('sponti-consents-card');
if(!card)return;
const AGB_LABEL='29. November 2026';
let client=null,busy=false,current=null;
const fmt=v=>v?new Date(v).toLocaleDateString('de-CH',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Zurich'}):'';

const style=document.createElement('style');
style.textContent='#sponti-consents-card .consent-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 20px;padding:16px 0;border-top:1px solid #e6ece3}'
+'#sponti-consents-card .consent-row:first-of-type{border-top:0}'
+'#sponti-consents-card .consent-text{flex:1 1 320px;min-width:0}'
+'#sponti-consents-card .consent-text strong{display:block;color:#193e34;font-size:15px;margin-bottom:4px}'
+'#sponti-consents-card .consent-text p{margin:0;color:#56665e;font-size:14px;line-height:1.55}'
+'#sponti-consents-card .consent-state{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;white-space:nowrap}'
+'#sponti-consents-card .consent-state.ok{background:#e4efdf;color:#1d5a3f}#sponti-consents-card .consent-state.warn{background:#fdebd9;color:#8a4316}#sponti-consents-card .consent-state.off{background:#eef0ec;color:#56665e}'
+'#sponti-consents-card .consent-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
+'#sponti-consents-card .consent-msg{flex-basis:100%;margin:0;font-size:13px;color:#56665e}';
document.head.appendChild(style);

card.innerHTML='<div class="account-card-heading"><div><h2>Zustimmungen.</h2><p>Hier siehst du, welchen Bedingungen du zugestimmt hast, und kannst der Werbenutzung deiner Inhalte widersprechen.</p></div></div>'
+'<div class="consent-row"><div class="consent-text"><strong>AGB von Sponti</strong><p data-agb-text>Wird geladen …</p></div><span class="consent-state off" data-agb-state>–</span></div>'
+'<div class="consent-row"><div class="consent-text"><strong>Bilder &amp; Texte für Werbung</strong><p>Gemäss <a href="/agb#ziffer-8" target="_blank" rel="noopener noreferrer">AGB, Ziffer 8</a> darf Sponti die Namen, Logos, Bilder und Kursbeschreibungen, die du hochlädst, auch zur Bewerbung deiner Angebote verwenden, zum Beispiel auf Instagram, im Newsletter oder in der WhatsApp-Community. Inhalte von deiner Website oder deinen Social-Media-Kanälen verwenden wir nur nach Rückfrage. Du kannst der Werbenutzung jederzeit widersprechen; deine Angebote bleiben auf Sponti sichtbar.</p><p data-media-text style="margin-top:6px"></p></div>'
+'<div class="consent-actions"><span class="consent-state off" data-media-state>–</span><button type="button" class="button account-secondary" data-media-no hidden>Widersprechen</button><button type="button" class="button button-primary" data-media-yes hidden>Widerspruch zurücknehmen</button></div><p class="consent-msg" data-media-msg role="status"></p></div>';

const $=s=>card.querySelector(s);
function render(){
  const r=current||{};
  const agbOk=r.agb_version===r.current_agb;
  $('[data-agb-text]').textContent=agbOk?'Du hast die aktuelle Fassung vom '+AGB_LABEL+' am '+fmt(r.agb_accepted_at)+' akzeptiert.':r.agb_version?'Du hast eine ältere Fassung akzeptiert. Bitte bestätige oben im Board die aktuelle Fassung vom '+AGB_LABEL+'.':'Noch keine Zustimmung gespeichert. Bitte bestätige oben im Board die aktuelle Fassung vom '+AGB_LABEL+'.';
  const agbState=$('[data-agb-state]');agbState.className='consent-state '+(agbOk?'ok':'warn');agbState.textContent=agbOk?'Akzeptiert':'Offen';
  const m=r.media_consent;
  const ms=$('[data-media-state]');ms.className='consent-state '+(m===false?'off':'ok');ms.textContent=m===false?'Widersprochen':'Erlaubt';
  $('[data-media-text]').textContent=m===false?'Du hast am '+fmt(r.media_consent_at)+' widersprochen. Sponti zeigt deine Inhalte nur auf der Plattform selbst, nicht in Werbung.':'';
  $('[data-media-yes]').hidden=m!==false;
  $('[data-media-no]').hidden=m===false;
}
async function load(){
  if(!client)return;
  const {data:{user}}=await client.auth.getUser();
  if(!user){card.hidden=true;return}
  const {data,error}=await client.rpc('sponti_provider_consent_status');
  const row=Array.isArray(data)?data[0]:data;
  if(error||!row){card.hidden=true;return}
  current=row;card.hidden=false;render();
}
async function set(value){
  if(busy||!client)return;
  if(!value&&!window.confirm('Der Werbenutzung widersprechen? Sponti verwendet deine Inhalte dann nicht mehr für Werbung ausserhalb der Plattform. Deine Angebote bleiben auf Sponti sichtbar, bereits veröffentlichte Beiträge werden nicht gelöscht.'))return;
  busy=true;const msg=$('[data-media-msg]');msg.textContent='Wird gespeichert …';
  card.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
    const {data,error}=await client.rpc('sponti_provider_set_media_consent',{p_consent:value});
    if(error)throw error;
    current={...current,media_consent:value,media_consent_at:data};render();
    msg.textContent=value?'Dein Widerspruch ist zurückgenommen. Danke!':'Dein Widerspruch ist gespeichert.';
  }catch(e){msg.textContent='Speichern hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';}
  finally{busy=false;card.querySelectorAll('button').forEach(b=>b.disabled=false);}
}
$('[data-media-yes]').addEventListener('click',()=>set(true));
$('[data-media-no]').addEventListener('click',()=>set(false));
// AGB-Bestätigung im Banner aktualisiert die Anzeige hier
document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('[data-agb-submit]'))setTimeout(load,1500)});
function init(){client=window.SpontiProviderSupabase;if(!client)return;client.auth.onAuthStateChange(()=>{setTimeout(load,0)});load()}
if(window.SpontiProviderSupabase)init();else window.addEventListener('sponti-provider-client-ready',init,{once:true});
})();
