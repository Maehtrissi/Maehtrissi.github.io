(()=>{
const member=document.querySelector('[data-provider-member]');
const banner=document.getElementById('sponti-stripe-banner');
const view=document.querySelector('[data-stripe-view]');
if(!member||!banner)return;
// Livebetrieb (Stripe Connect live).
const FUNCTION_NAME='sponti-connect-onboarding-live';
const BASE='https://ehifskiigrfpxeiruyxr.supabase.co/functions/v1/';
const KEY='sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
const title=banner.querySelector('[data-stripe-title]');
const text=banner.querySelector('[data-stripe-text]');
const more=banner.querySelector('[data-stripe-more]');
const v={
 state:view&&view.querySelector('[data-stripe-state]'),
 text:view&&view.querySelector('[data-stripe-view-text]'),
 dash:view&&view.querySelector('[data-stripe-dashboard]'),
 note:view&&view.querySelector('[data-stripe-view-note]'),
 help:view&&view.querySelector('[data-stripe-help]')
};
let checked=false,busy=false;
function token(){
 try{
  const raw=localStorage.getItem('sponti-provider-auth');
  const session=raw?JSON.parse(raw):null;
  if(!session||!session.access_token)return '';
  if(session.expires_at&&session.expires_at*1000<Date.now()+5000)return '';
  return session.access_token;
 }catch(e){return '';}
}
async function call(action){
 const jwt=token();
 if(!jwt)return {status:0,data:{}};
 const response=await fetch(BASE+FUNCTION_NAME,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+jwt,apikey:KEY},body:JSON.stringify({action})});
 let data={};try{data=await response.json();}catch(e){}
 return {status:response.status,data};
}
function setNote(el,message){if(!el)return;el.textContent=message||'';el.hidden=!message;}
function render(kind){
 // kind: 'start' | 'review' | 'done' | 'locked'
 if(kind==='start'||kind==='review'){
  title.textContent='Noch offen: Stripe-Konto einrichten';
  text.textContent=kind==='review'
   ?'Du hast Stripe schon angefangen, aber es fehlen noch Angaben oder Stripe prüft noch. Mache mit dem Link aus der E-Mail weiter.'
   :'Ohne Stripe-Konto können Kunden nicht bei dir bezahlen. Den Link zum Onboarding erhältst du per E-Mail. Öffne die E-Mail und folge dem Link. Das dauert nur wenige Minuten. Sponti schickt die E-Mail von Hand, sie kann also noch etwas auf sich warten lassen. Schau auch im Spam-Ordner nach.';
  banner.hidden=true;
 }else banner.hidden=true;
 if(!view)return;
 const map={
  start:['Noch nicht eingerichtet','Richte dein Stripe-Konto mit dem Link aus der E-Mail einmal ein. Sponti schickt diese E-Mail von Hand. Ist sie noch nicht da, hab etwas Geduld und schau auch im Spam-Ordner nach. Danach können Kunden bei dir bezahlen, und du erhältst deinen Anteil direkt auf dein Bankkonto.'],
  review:['Unvollständig','Bei Stripe fehlen noch Angaben, oder Stripe prüft sie noch. Mache mit dem Link aus der E-Mail dort weiter, wo du aufgehört hast.'],
  done:['Bereit','Bei Stripe siehst du dein Guthaben, deine Auszahlungen und dein Bankkonto. Melde dich dort mit der Telefonnummer an, die du bei der Einrichtung angegeben hast. Stripe schickt dir einen Code.'],
  locked:['Noch nicht verfügbar','Das Stripe-Konto steht nach der Freischaltung durch Sponti zur Verfügung. Den Link zum Onboarding erhältst du dann per E-Mail.']
 };
 const m=map[kind]||map.locked;
 v.state.textContent=m[0];v.state.setAttribute('data-kind',kind);v.text.textContent=m[1];
 v.dash.hidden=kind!=='done';
 if(v.help)v.help.hidden=kind==='done';
}
function isComplete(d){
 if(d.ready===true)return true;
 return d.onboarding_complete===true&&d.transfers_enabled===true&&!(d.requirements_due>0);
}
async function check(){
 if(checked||member.hidden)return;
 if(!token())return;
 checked=true;
 try{
  const {status,data}=await call('status');
  if(status===403){checked=false;render('locked');return;}
  if(status!==200){checked=false;banner.hidden=true;return;}
  if(data.live_enabled===false){banner.hidden=true;return;}
  if(isComplete(data)){render('done');return;}
  render((data.details_submitted===true||data.onboarding_complete===true)?'review':'start');
 }catch(e){checked=false;banner.hidden=true;}
}
async function openDashboard(){
 if(busy||!v.dash)return;busy=true;v.dash.disabled=true;setNote(v.note,'');
 const label=v.dash.textContent;v.dash.textContent='Stripe wird geöffnet …';
 const tab=window.open('','_blank');
 // Der neue Tab bleibt sonst weiss, bis der Link von Stripe da ist.
 try{if(tab){tab.opener=null;tab.document.title='Stripe wird geöffnet …';tab.document.body.style.cssText='font:18px sans-serif;padding:48px 24px;text-align:center;color:#193b30';tab.document.body.textContent='Stripe wird geöffnet …';}}catch(e){}
 try{
  const {status,data}=await call('dashboard');
  if(status===200&&typeof data.dashboard_url==='string'&&/^https:\/\/(connect|dashboard)\.stripe\.com\//.test(data.dashboard_url)){
   if(tab){tab.location.href=data.dashboard_url;}else window.location.assign(data.dashboard_url);
   busy=false;v.dash.disabled=false;v.dash.textContent=label;return;
  }
  if(tab)tab.close();
  setNote(v.note,data.error||'Stripe konnte nicht geöffnet werden. Bitte versuche es nochmals.');
 }catch(e){if(tab)tab.close();setNote(v.note,'Keine Verbindung zu Stripe. Bitte versuche es gleich nochmals.');}
 busy=false;v.dash.disabled=false;v.dash.textContent=label;
}
if(v.dash)v.dash.addEventListener('click',openDashboard);
if(more)more.addEventListener('click',()=>{const tab=document.querySelector('[data-board-tab="stripe"]');if(tab)tab.click();});
new MutationObserver(()=>check()).observe(member,{attributes:true,attributeFilter:['hidden']});
check();
// Erneut prüfen, z. B. nachdem Sponti den Anbieter freigeschaltet hat.
let tries=0;const timer=setInterval(()=>{tries++;if(tries>60){clearInterval(timer);return;}if(!checked)check();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!checked)check();});
window.addEventListener('focus',()=>{if(!checked)check();});
})();
