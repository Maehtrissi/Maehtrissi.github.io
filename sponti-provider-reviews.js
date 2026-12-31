/*
 * Sponti – Bereich "Bewertungen" im Anbieterboard
 * Zeigt die von Sponti freigegebenen Bewertungen der eigenen Kurse
 * (RPC public.provider_course_reviews, Client: window.SpontiProviderDb).
 */
(()=>{
'use strict';
const box=document.querySelector('[data-provider-reviews]');
if(!box)return;
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const stars=n=>'★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(0,5-n);
const date=new Intl.DateTimeFormat('de-CH',{dateStyle:'medium',timeZone:'Europe/Zurich'});
let loaded=false;

// Eigene Antwort: öffentlich unter der Bewertung, jederzeit änderbar oder entfernbar.
function replyArea(r){
 const area=make('div','sponti-provider-own-reply');
 const button=(text,cls,click)=>{const b=make('button',cls,text);b.type='button';b.addEventListener('click',click);return b;};
 async function save(text,message,note){
  const {error}=await window.SpontiProviderDb.rpc('provider_reply_to_review',{p_review:r.id,p_reply:text});
  if(error){note.textContent=error.message||'Speichern hat nicht geklappt. Bitte versuche es nochmals.';return false;}
  r.provider_reply=text;show();window.SpontiGespeichert?.(message);return true;
 }
 function show(){
  area.replaceChildren();
  if(!r.provider_reply){area.append(button('Antworten','button account-secondary',edit));return;}
  const box=make('div','sponti-provider-review-reply'),tools=make('div','sponti-provider-reply-tools'),note=make('p','sponti-provider-reply-note');
  note.setAttribute('role','alert');
  box.append(make('strong','','Deine Antwort'),make('p','',r.provider_reply));
  tools.append(button('Antwort bearbeiten','account-text-button',edit),button('Entfernen','account-text-button',()=>{if(window.confirm('Deine Antwort entfernen?'))save('','Antwort entfernt.',note);}));
  area.append(box,tools,note);
 }
 function edit(){
  const form=make('form'),label=make('label','','Deine Antwort'),field=make('textarea'),help=make('p','account-help','Deine Antwort erscheint öffentlich unter der Bewertung. Bitte nenne keine persönlichen Angaben von Teilnehmenden.');
  const note=make('p','sponti-provider-reply-note'),tools=make('div','sponti-provider-reply-tools'),send=make('button','button button-primary','Antwort veröffentlichen');
  field.rows=4;field.maxLength=1500;field.required=true;field.value=r.provider_reply||'';
  note.setAttribute('role','alert');
  label.append(field);tools.append(send,button('Abbrechen','account-text-button',show));form.append(label,help,tools,note);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   const text=field.value.trim();
   if(!text){note.textContent='Bitte schreibe zuerst eine Antwort.';return;}
   send.disabled=true;note.textContent='';
   if(!await save(text,'Deine Antwort ist gespeichert.',note))send.disabled=false;
  });
  area.replaceChildren(form);field.focus();
 }
 show();
 return area;
}

async function load(){
 const db=window.SpontiProviderDb;
 if(!db){setTimeout(load,400);return;}
 loaded=true;
 const status=box.querySelector('[data-reviews-status]');
 const list=box.querySelector('[data-reviews-list]');
 const summary=box.querySelector('[data-reviews-summary]');
 status.textContent='Bewertungen werden geladen …';
 const {data,error}=await db.rpc('provider_course_reviews');
 if(error){status.textContent='Bewertungen konnten gerade nicht geladen werden. Bitte lade die Seite neu.';loaded=false;return;}
 const rows=data||[];
 list.replaceChildren();
 if(!rows.length){status.textContent='Noch keine Bewertungen. Nach jedem Kurs bekommen deine Teilnehmenden automatisch eine E-Mail mit der Bitte um eine Bewertung. Sponti prüft sie kurz und zeigt sie dir dann hier.';summary.hidden=true;return;}
 status.textContent='';
 const rated=rows.filter(r=>r.rating);
 if(rated.length){
  const avg=rated.reduce((s,r)=>s+r.rating,0)/rated.length;
  summary.hidden=false;
  summary.replaceChildren(make('strong','',avg.toFixed(1).replace('.',',')),make('span','sponti-reviews-stars',stars(Math.round(avg))),make('span','',rated.length+(rated.length===1?' Bewertung':' Bewertungen')));
 }
 for(const r of rows){
  const card=make('article','sponti-provider-review');
  const head=make('div','sponti-provider-review-head');
  head.append(make('strong','',r.name||'Teilnehmer/in'));
  if(r.rating)head.append(make('span','sponti-reviews-stars',stars(r.rating)));
  card.append(head,make('small','',(r.course||'Kurs')+(r.starts_at?' · '+date.format(new Date(r.starts_at)):'')),make('p','',r.review));
  if(r.reply){const rep=make('div','sponti-provider-review-reply');rep.append(make('strong','','Antwort von Sponti'),make('p','',r.reply));card.append(rep);}
  card.append(replyArea(r));
  list.append(card);
 }
}

const style=document.createElement('style');
style.textContent=`
[data-reviews-summary]{display:flex;align-items:center;gap:12px;margin:4px 0 18px;padding:14px 16px;border-radius:14px;background:#f6f8f2;border:1px solid #dbe6db}
[data-reviews-summary] strong{font:700 28px "Playfair Display",Georgia,serif;color:#173e30}
[data-reviews-summary] span:last-child{color:#5f7067;font-size:13px}
.sponti-reviews-stars{color:#f0a233;letter-spacing:1px;font-size:16px}
.sponti-provider-review{padding:16px 0;border-top:1px solid #e7eee5}
.sponti-provider-review:first-child{border-top:0}
.sponti-provider-review-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.sponti-provider-review small{display:block;color:#6b7d72;font-size:12px;margin-top:2px}
.sponti-provider-review p{margin:8px 0 0;line-height:1.6;white-space:pre-wrap;color:#19342d}
.sponti-provider-review-reply{margin-top:10px;padding:10px 14px;border-left:3px solid #c9dccb;background:#f8faf5;border-radius:0 10px 10px 0}
.sponti-provider-review-reply p{margin:4px 0 0}
.sponti-provider-own-reply{margin-top:12px}
.sponti-provider-own-reply textarea{display:block;width:100%;box-sizing:border-box;margin-top:8px!important}
.sponti-provider-reply-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin-top:8px}
.sponti-provider-review .sponti-provider-reply-note{margin:8px 0 0;color:#a33b22;font-size:14px}
.sponti-provider-reply-note:empty{display:none}
`;
document.head.appendChild(style);

// Erst laden, wenn der Bereich geöffnet wird.
document.querySelector('[data-board-tab="reviews"]')?.addEventListener('click',()=>{if(!loaded)load();});
})();
