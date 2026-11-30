(function(){
'use strict';
// Standard-Tarif nach der Gratisphase (AGB Ziffer 7.5):
// Ab 14 Tagen vor Ende der Gratisphase erscheint oben im Board ein Hinweis (wie bei Stripe),
// in den Kontodaten steht der Stand. Die Zustimmung wird mit Datum gespeichert und erscheint im CRM.
const banner=document.getElementById('sponti-tariff-banner');
const card=document.getElementById('sponti-tariff-card');
if(!banner&&!card)return;
const NOTICE_DAYS=14;
let client=null,busy=false,current=null;
const fmt=v=>v?new Date(v).toLocaleDateString('de-CH',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Zurich'}):'';
const daysLeft=v=>Math.ceil((new Date(v).getTime()-Date.now())/86400000);

const style=document.createElement('style');
style.textContent='#sponti-tariff-banner .sponti-tariff-actions{display:flex;flex-wrap:wrap;gap:8px;flex:0 0 auto}#sponti-tariff-banner .sponti-tariff-actions .button{min-height:42px}'
+'#sponti-tariff-card .tariff-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 20px}'
+'#sponti-tariff-card .tariff-row p{margin:0;color:#56665e;font-size:14px;line-height:1.55;flex:1 1 320px}'
+'#sponti-tariff-card .tariff-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
+'@media(max-width:700px){#sponti-tariff-banner .sponti-tariff-actions{width:100%}#sponti-tariff-banner .sponti-tariff-actions .button{flex:1}}';
document.head.appendChild(style);

const PRICE='Danach kostet Sponti <b>CHF 15 pro Monat</b>, zusätzlich zur Provision pro Buchung. Keine Mindestlaufzeit, jederzeit auf Ende des Monats kündbar (<a href="/agb#ziffer-7" target="_blank" rel="noopener noreferrer">AGB Ziffer 7.5 und 7.6</a>).';
if(banner)banner.innerHTML='<div><strong data-tariff-title>Deine Gratisphase endet bald</strong><p><span data-tariff-text></span> '+PRICE+'</p><p class="sponti-stripe-note" data-tariff-msg role="status" hidden></p></div><div class="sponti-tariff-actions"><button type="button" class="button button-primary" data-tariff-yes>Ja, ich möchte weitermachen</button></div>';
if(card)card.innerHTML='<div class="account-card-heading"><div><h2>Standard-Tarif.</h2></div></div><div class="tariff-row"><p data-tariff-card-text>Wird geladen …</p><div class="tariff-actions"><span class="consent-state off" data-tariff-state>–</span><button type="button" class="button button-primary" data-tariff-yes hidden>Zustimmen</button></div></div><p class="consent-msg" data-tariff-card-msg role="status" style="margin:10px 0 0;font-size:13px;color:#56665e"></p>';

function render(){
  const r=current;
  if(!r||r.crm_status!=='Live'||!r.free_until){if(banner)banner.hidden=true;if(card)card.hidden=true;return}
  const left=daysLeft(r.free_until);
  const accepted=!!r.tariff_accepted_at;
  if(banner){
    banner.hidden=accepted||left>NOTICE_DAYS;
    banner.querySelector('[data-tariff-title]').textContent=left>0?'Deine Gratisphase endet bald':'Deine Gratisphase ist abgelaufen';
    banner.querySelector('[data-tariff-text]').textContent=left>0?'Deine 2 Gratismonate enden am '+fmt(r.free_until)+' (noch '+left+(left===1?' Tag':' Tage')+').':'Deine 2 Gratismonate sind am '+fmt(r.free_until)+' abgelaufen. Damit deine Kurse weiter gebucht werden können, brauchen wir deine Zustimmung.';
  }
  if(card){
    card.hidden=false;
    const st=card.querySelector('[data-tariff-state]');
    st.className='consent-state '+(accepted?'ok':left<=NOTICE_DAYS?'warn':'off');
    st.textContent=accepted?'Zugestimmt':left>0?'Gratisphase':'Offen';
    card.querySelector('[data-tariff-card-text]').innerHTML=accepted
      ?'Du hast dem Standard-Tarif am '+fmt(r.tariff_accepted_at)+' zugestimmt: CHF 15 pro Monat ab '+fmt(r.free_until)+', zusätzlich zur Provision. Kündigen kannst du jederzeit per E-Mail an info@sponti-switzerland.ch.'
      :(left>0?'Deine Gratisphase läuft bis '+fmt(r.free_until)+'. ':'Deine Gratisphase ist am '+fmt(r.free_until)+' abgelaufen. ')+PRICE;
    card.querySelector('[data-tariff-yes]').hidden=accepted;
  }
}
async function load(){
  if(!client)return;
  const {data:{user}}=await client.auth.getUser();
  if(!user){current=null;render();return}
  const {data,error}=await client.rpc('sponti_provider_tariff_status');
  current=error?null:(Array.isArray(data)?data[0]:data)||null;render();
}
async function accept(source){
  if(busy||!client||!current)return;
  if(!window.confirm('Standard-Tarif zustimmen?\n\nAb '+fmt(current.free_until)+' kostet Sponti CHF 15 pro Monat, zusätzlich zur Provision pro Buchung. Keine Mindestlaufzeit, jederzeit auf Ende des Monats kündbar.'))return;
  busy=true;
  const msg=source==='banner'?banner.querySelector('[data-tariff-msg]'):card.querySelector('[data-tariff-card-msg]');
  if(msg){msg.hidden=false;msg.textContent='Wird gespeichert …';}
  document.querySelectorAll('[data-tariff-yes]').forEach(b=>b.disabled=true);
  try{
    const {data,error}=await client.rpc('sponti_provider_accept_tariff',{p_confirm:true});
    if(error)throw error;
    current={...current,tariff_accepted_at:data};render();
    const cm=card&&card.querySelector('[data-tariff-card-msg]');if(cm)cm.textContent='Danke! Schön, dass du dabei bleibst.';
  }catch(e){if(msg)msg.textContent='Speichern hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';}
  finally{busy=false;document.querySelectorAll('[data-tariff-yes]').forEach(b=>b.disabled=false);}
}
if(banner)banner.querySelector('[data-tariff-yes]').addEventListener('click',()=>accept('banner'));
if(card)card.querySelector('[data-tariff-yes]').addEventListener('click',()=>accept('card'));
function init(){client=window.SpontiProviderSupabase;if(!client)return;client.auth.onAuthStateChange(()=>{setTimeout(load,0)});load()}
if(window.SpontiProviderSupabase)init();else window.addEventListener('sponti-provider-client-ready',init,{once:true});
})();
