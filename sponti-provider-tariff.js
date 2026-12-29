(function(){
'use strict';
// Standard-Tarif nach der Gratisphase (AGB Ziffer 7.5):
// Die Gratisphase dauert mindestens 2 Monate und läuft weiter (free_open), bis Sponti sie im CRM beendet.
// Sobald das Ende feststeht (14 Tage im Voraus), erscheint oben im Board ein Hinweis (wie bei Stripe),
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

const PRICE='Mit dem Standard-Tarif für <b>CHF 15 pro Monat</b> bewerben wir deine Kurse zusätzlich. Ohne ihn zahlst du keine Monatsgebühr, und deine Kurse bleiben sichtbar und buchbar. Die Provision pro Buchung bleibt in beiden Fällen gleich. Mit Standard-Tarif bekommst du monatlich eine Rechnung per E-Mail oder hinterlegst freiwillig eine Karte. Keine Mindestlaufzeit, jederzeit auf Ende des Monats kündbar (<a href="/agb#ziffer-7" target="_blank" rel="noopener noreferrer">AGB Ziffer 7.5 und 7.7</a>).';
if(banner)banner.innerHTML='<div><strong data-tariff-title>Deine Gratisphase endet bald</strong><p><span data-tariff-text></span> '+PRICE+'</p><p class="sponti-stripe-note" data-tariff-msg role="status" hidden></p></div><div class="sponti-tariff-actions"><button type="button" class="button button-primary" data-tariff-yes>Ja, Standard-Tarif starten</button></div>';
if(card)card.innerHTML='<div class="account-card-heading"><div><h2>Standard-Tarif.</h2></div></div><div class="tariff-row"><p data-tariff-card-text>Wird geladen …</p><div class="tariff-actions"><span class="consent-state off" data-tariff-state>–</span><button type="button" class="button button-primary" data-tariff-yes hidden>Zustimmen</button></div></div><div class="tariff-row" data-billing-row hidden style="margin-top:14px;padding-top:14px;border-top:1px solid #e6ece3"><p data-billing-text></p><div class="tariff-actions"><button type="button" class="button account-secondary" data-card-add hidden>Karte hinterlegen</button><button type="button" class="button account-secondary" data-card-remove hidden>Karte entfernen</button></div></div><p class="consent-msg" data-tariff-card-msg role="status" style="margin:10px 0 0;font-size:13px;color:#56665e"></p>';

function render(){
  const r=current;
  if(!r||r.crm_status!=='Live'||!r.free_until){if(banner)banner.hidden=true;if(card)card.hidden=true;return}
  const left=daysLeft(r.free_until);
  const accepted=!!r.tariff_accepted_at;
  const open=!!r.free_open;
  if(banner){
    banner.hidden=accepted||open||left>NOTICE_DAYS;
    banner.querySelector('[data-tariff-title]').textContent=left>0?'Deine Gratisphase endet bald':'Deine Gratisphase ist abgelaufen';
    banner.querySelector('[data-tariff-text]').textContent=left>0?'Deine Gratisphase endet am '+fmt(r.free_until)+' (noch '+left+(left===1?' Tag':' Tage')+').':'Deine Gratisphase ist am '+fmt(r.free_until)+' abgelaufen.';
  }
  if(card){
    card.hidden=false;
    const st=card.querySelector('[data-tariff-state]');
    st.className='consent-state '+(accepted?'ok':!open&&left<=NOTICE_DAYS?'warn':'off');
    st.textContent=accepted&&r.billing_cancel_at?'Gekündigt':accepted&&r.billing_paused_at?'Pausiert':accepted?'Zugestimmt':open||left>0?'Gratisphase':'Offen';
    card.querySelector('[data-tariff-card-text]').innerHTML=accepted&&r.billing_cancel_at
      ?'Dein Standard-Tarif endet am '+fmt(r.billing_cancel_at)+'. Danach zahlst du keine Monatsgebühr mehr. Deine Kurse bleiben sichtbar und buchbar, nur die zusätzliche Werbung entfällt.'
      :accepted?'Du hast dem Standard-Tarif am '+fmt(r.tariff_accepted_at)+' zugestimmt: Ab '+fmt(r.free_until)+' bewerben wir deine Kurse zusätzlich für CHF 15 pro Monat. Die Provision bleibt gleich. Kündigen kannst du jederzeit per E-Mail an info@sponti-switzerland.ch.'
      :open?'Deine Gratisphase läuft'+(left>0?' mindestens bis '+fmt(r.free_until)+' und danach weiter':' weiter')+', bis wir dir das Ende mitteilen. Du erfährst es mindestens 14 Tage im Voraus per E-Mail und musst jetzt nichts tun.'
      :(left>0?'Deine Gratisphase läuft bis '+fmt(r.free_until)+'. ':'Deine Gratisphase ist am '+fmt(r.free_until)+' abgelaufen. ')+PRICE;
    card.querySelector('[data-tariff-yes]').hidden=accepted||open;
    const br=card.querySelector('[data-billing-row]');br.hidden=!accepted||!!r.billing_cancel_at&&!['payment_failed','overdue'].includes(r.billing_status);
    if(accepted){
      const cardOn=!!r.billing_card_on_file;
      card.querySelector('[data-billing-text]').innerHTML=!r.billing_active?'Die Abrechnung wird eingerichtet …':
        r.billing_status==='payment_failed'?'<b>Die letzte Kartenzahlung hat nicht geklappt.</b> Du hast die Rechnung mit Zahlungslink per E-Mail erhalten. Die nächsten Monate kommen wieder per Rechnung, ausser du hinterlegst erneut eine Karte.':
        r.billing_status==='overdue'?'<b>Eine Rechnung ist noch offen.</b> Den Zahlungslink findest du in der Rechnung, die du per E-Mail erhalten hast.':
        r.billing_paused_at?'<b>Pausiert:</b> Dein Standard-Tarif ist zurzeit pausiert. Du bekommst keine neue Rechnung, bis wir ihn fortsetzen. Deine Kurse bleiben sichtbar und buchbar.':
        (r.billing_next_at&&new Date(r.billing_next_at)>new Date()?'<b>Nächste Rechnung am '+fmt(r.billing_next_at)+'.</b> ':'')+(
        cardOn?'<b>Zahlung per Karte:</b> Die CHF 15 werden jeden Monat automatisch abgebucht, den Beleg bekommst du per E-Mail. Klappt eine Zahlung nicht, schicken wir dir eine Rechnung.':
        '<b>Zahlung per Rechnung:</b> Du bekommst jeden Monat eine Rechnung per E-Mail mit Zahlungslink, zahlbar innert 10 Tagen. Wenn du möchtest, kannst du eine Karte hinterlegen; dann wird automatisch abgebucht.');
      card.querySelector('[data-card-add]').hidden=!r.billing_active||cardOn;
      card.querySelector('[data-card-remove]').hidden=!r.billing_active||!cardOn;
    }
  }
}
async function billing(action){
  const {data,error}=await client.functions.invoke('sponti-billing',{body:{action}});
  if(error)throw error;return data;
}
let starting=false;
async function startBilling(){
  if(starting||!current||!current.tariff_accepted_at||current.billing_active)return;
  starting=true;
  try{await billing('start');current={...current,billing_active:true,billing_status:current.billing_status||'scheduled'};}catch(e){}
  finally{starting=false;render();}
}
async function cardAction(action){
  if(busy)return;
  if(action==='card_remove'&&!window.confirm('Karte entfernen? Du bekommst die CHF 15 dann wieder jeden Monat als Rechnung per E-Mail.'))return;
  busy=true;const msg=card.querySelector('[data-tariff-card-msg]');msg.textContent=action==='card'?'Du wirst zu Stripe weitergeleitet …':'Wird gespeichert …';
  card.querySelectorAll('[data-card-add],[data-card-remove]').forEach(b=>b.disabled=true);
  try{
    const res=await billing(action);
    if(action==='card'&&res&&res.url&&/^https:\/\/checkout\.stripe\.com\//.test(res.url)){location.href=res.url;return;}
    current={...current,billing_card_on_file:false};render();msg.textContent='Die Karte ist entfernt. Du bekommst künftig eine Rechnung per E-Mail.';
  }catch(e){msg.textContent='Das hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';}
  finally{busy=false;card.querySelectorAll('[data-card-add],[data-card-remove]').forEach(b=>b.disabled=false);}
}
async function load(){
  if(!client)return;
  const {data:{user}}=await client.auth.getUser();
  if(!user){current=null;render();return}
  const {data,error}=await client.rpc('sponti_provider_tariff_status');
  current=error?null:(Array.isArray(data)?data[0]:data)||null;render();
  if(current&&current.tariff_accepted_at&&!current.billing_active)startBilling();
}
async function accept(source){
  if(busy||!client||!current)return;
  if(!window.confirm('Standard-Tarif zustimmen?\n\nAb '+fmt(current.free_until)+' bewerben wir deine Kurse zusätzlich für CHF 15 pro Monat. Die Provision pro Buchung bleibt gleich. Keine Mindestlaufzeit, jederzeit auf Ende des Monats kündbar.'))return;
  busy=true;
  const msg=source==='banner'?banner.querySelector('[data-tariff-msg]'):card.querySelector('[data-tariff-card-msg]');
  if(msg){msg.hidden=false;msg.textContent='Wird gespeichert …';}
  document.querySelectorAll('[data-tariff-yes]').forEach(b=>b.disabled=true);
  try{
    const {data,error}=await client.rpc('sponti_provider_accept_tariff',{p_confirm:true});
    if(error)throw error;
    current={...current,tariff_accepted_at:data};render();
    await startBilling();
    const cm=card&&card.querySelector('[data-tariff-card-msg]');if(cm)cm.textContent='Danke! Dein Standard-Tarif ist bestätigt.';
  }catch(e){if(msg)msg.textContent='Speichern hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';}
  finally{busy=false;document.querySelectorAll('[data-tariff-yes]').forEach(b=>b.disabled=false);}
}
if(banner)banner.querySelector('[data-tariff-yes]').addEventListener('click',()=>accept('banner'));
if(card){card.querySelector('[data-tariff-yes]').addEventListener('click',()=>accept('card'));
 card.querySelector('[data-card-add]').addEventListener('click',()=>cardAction('card'));
 card.querySelector('[data-card-remove]').addEventListener('click',()=>cardAction('card_remove'));}
// Rückkehr von Stripe nach dem Hinterlegen der Karte
(function(){const k=new URLSearchParams(location.search).get('karte');if(!k)return;
 const show=()=>{const tab=document.querySelector('[data-board-tab="security"]');if(tab)tab.click();const m=card&&card.querySelector('[data-tariff-card-msg]');if(m)m.textContent=k==='gespeichert'?'Danke! Deine Karte ist hinterlegt. Ab jetzt wird automatisch abgebucht (Anzeige aktualisiert sich in wenigen Sekunden).':'Du hast das Hinterlegen der Karte abgebrochen. Es bleibt bei der Rechnung.';setTimeout(load,4000);};
 setTimeout(show,900);history.replaceState(null,'',location.pathname);})();
function init(){client=window.SpontiProviderSupabase;if(!client)return;client.auth.onAuthStateChange(()=>{setTimeout(load,0)});load()}
if(window.SpontiProviderSupabase)init();else window.addEventListener('sponti-provider-client-ready',init,{once:true});
})();
