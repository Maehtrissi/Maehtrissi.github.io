(function(){
'use strict';
// Fordert Anbieter auf, die aktuelle AGB-Fassung zu bestätigen, solange sie nicht dokumentiert ist.
const VERSION='2026-11-29';
const VERSION_LABEL='29. November 2026';
const box=document.getElementById('sponti-agb-banner');
if(!box)return;
let client=null,busy=false;

const style=document.createElement('style');
style.textContent='.sponti-agb-banner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 20px;margin:0 0 18px;padding:18px 20px;border:1px solid #f0c9a8;border-radius:16px;background:#fff7ef;color:#3f2a1b}'
+'.sponti-agb-banner[hidden]{display:none}.sponti-agb-banner strong{display:block;color:#7a3d12;font-size:15px;margin-bottom:4px}'
+'.sponti-agb-banner p{margin:0;font-size:14px;line-height:1.5}.sponti-agb-banner a{color:#14533e;text-decoration:underline}'
+'.sponti-agb-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px}.sponti-agb-actions label{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;cursor:pointer}'
+'.sponti-agb-actions input{width:18px;height:18px;accent-color:#14533e}.sponti-agb-actions button{border:0;border-radius:999px;background:#14533e;color:#fff;font:inherit;font-weight:700;padding:10px 18px;cursor:pointer}'
+'.sponti-agb-actions button:disabled{opacity:.5;cursor:not-allowed}.sponti-agb-msg{flex-basis:100%;font-size:13px;margin:0}'
+'.sponti-agb-banner.is-done{border-color:#cfe0cc;background:#f0f6ee}.sponti-agb-banner.is-done strong{color:#14533e}';
document.head.appendChild(style);

box.className='sponti-agb-banner';
box.setAttribute('role','region');
box.setAttribute('aria-label','Neue AGB bestätigen');
box.innerHTML='<div><strong>Neue AGB: bitte bestätigen</strong><p>Wir haben unsere AGB überarbeitet (Fassung vom '+VERSION_LABEL+'). Bitte lies sie und bestätige sie, damit wir weiter zusammenarbeiten können. <a href="/agb#anbieter" target="_blank" rel="noopener noreferrer">AGB lesen</a></p></div>'
+'<div class="sponti-agb-actions"><label><input type="checkbox" data-agb-check> Ich akzeptiere die AGB</label><button type="button" data-agb-submit disabled>Bestätigen</button></div><p class="sponti-agb-msg" data-agb-msg role="status"></p>';
const check=box.querySelector('[data-agb-check]');
const submit=box.querySelector('[data-agb-submit]');
const msg=box.querySelector('[data-agb-msg]');

async function refresh(){
  if(!client)return;
  const {data:{user}}=await client.auth.getUser();
  if(!user){box.hidden=true;return}
  const {data,error}=await client.rpc('sponti_provider_agb_status');
  if(error){box.hidden=true;return}
  const row=Array.isArray(data)?data[0]:data;
  if(!row){box.hidden=true;return}
  box.hidden=row.agb_version===VERSION;
}
check.addEventListener('change',()=>{submit.disabled=!check.checked||busy});
submit.addEventListener('click',async()=>{
  if(busy||!check.checked||!client)return;
  busy=true;submit.disabled=true;check.disabled=true;msg.textContent='Wird gespeichert …';
  try{
    const {error}=await client.rpc('sponti_provider_accept_agb',{p_confirm:true,p_version:VERSION});
    if(error)throw error;
    box.classList.add('is-done');
    box.innerHTML='<div><strong>Danke! Die AGB sind bestätigt.</strong><p>Fassung vom '+VERSION_LABEL+'.</p></div>';
    window.SpontiGespeichert?.('Danke! Die AGB sind bestätigt.');
    setTimeout(()=>{box.hidden=true},4000);
  }catch(e){
    check.disabled=false;submit.disabled=!check.checked;
    msg.textContent='Speichern hat nicht geklappt. Bitte versuche es nochmals oder schreib uns an info@sponti-switzerland.ch.';
  }finally{busy=false}
});
function init(){client=window.SpontiProviderSupabase;if(!client)return;client.auth.onAuthStateChange(()=>{setTimeout(refresh,0)});refresh()}
if(window.SpontiProviderSupabase)init();else window.addEventListener('sponti-provider-client-ready',init,{once:true});
})();
