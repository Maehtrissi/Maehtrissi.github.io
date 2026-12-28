/*
 * Sponti – Sterne-Auswahl (1–5) für Bewertungsformulare und
 * «Kurs bewerten» bei besuchten Kursen im Kundenkonto (Meine Buchungen).
 * Gestaltung: sponti-reviews.css
 */
(()=>{
'use strict';
const LABELS=['Nicht gut','Geht so','Gut','Sehr gut','Ausgezeichnet'];
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};

function stars(legend){
 const box=make('fieldset','sponti-stars'),row=make('div','sponti-stars-row'),hint=make('span','sponti-stars-hint');
 LABELS.forEach((text,i)=>{
  const label=make('label'),input=make('input');
  input.type='radio';input.name='rating';input.value=String(i+1);input.required=true;
  input.setAttribute('aria-label',(i+1)+(i?' Sterne: ':' Stern: ')+text);
  const star=make('span','','★');star.setAttribute('aria-hidden','true');
  input.addEventListener('change',()=>{hint.textContent=text;});
  label.append(input,star);row.append(label);
 });
 hint.setAttribute('aria-hidden','true');
 box.append(make('legend','',legend),row,hint);
 return box;
}
document.querySelectorAll('[data-star-rating]').forEach(slot=>{
 const box=stars(slot.dataset.starRating);
 slot.replaceWith(box);
 box.form?.addEventListener('reset',()=>{box.querySelector('.sponti-stars-hint').textContent='';});
});

// Kundenkonto: Knopf und Formular an eine vergangene Buchung anhängen.
function booking(row,item,client){
 if(row.reviewed){item.append(make('p','booking-reviewed','Du hast diesen Kurs bewertet. Danke!'));return;}
 if(!row.can_review)return;
 const actions=make('div','booking-actions'),open=make('button','booking-review','Kurs bewerten');
 open.type='button';actions.append(open);item.append(actions);
 open.addEventListener('click',()=>{
  const form=make('form','booking-review-form');
  if(row.provider_name)form.append(make('p','booking-review-provider','Kursanbieter: '+row.provider_name));
  const text=make('textarea');text.name='review';text.required=true;text.minLength=10;text.maxLength=1500;text.rows=4;text.placeholder='Was hat dir gefallen? Was könnte besser sein?';
  const textLabel=make('label','','Deine Erfahrung');textLabel.append(text);
  const name=make('input');name.name='name';name.maxLength=80;name.autocomplete='given-name';name.placeholder='z. B. Anna';
  const nameLabel=make('label','','Angezeigter Name (leer = dein Vorname)');nameLabel.append(name);
  const send=make('button','booking-review','Bewertung senden'),cancel=make('button','booking-cancel is-ghost','Abbrechen');
  send.type='submit';cancel.type='button';
  const buttons=make('div','booking-review-buttons');buttons.append(send,cancel);
  const status=make('p','booking-review-error');status.setAttribute('role','alert');status.hidden=true;
  form.append(stars('Wie war der Kurs?'),textLabel,nameLabel,make('small','','Wir prüfen jede Bewertung kurz, bevor sie auf Sponti erscheint.'),status,buttons);
  actions.replaceChildren(form);
  form.querySelector('input').focus();
  cancel.addEventListener('click',()=>{actions.replaceChildren(open);open.focus();});
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   send.disabled=cancel.disabled=true;send.textContent='Wird gesendet …';status.hidden=true;
   try{
    const {error}=await client.rpc('customer_submit_review',{p_booking_id:row.id,p_rating:Number(new FormData(form).get('rating')),p_text:text.value.trim(),p_name:name.value.trim()});
    if(error)throw error;
    const done=make('p','booking-reviewed','Danke für deine Bewertung! Wir prüfen sie kurz und veröffentlichen sie dann.');
    done.setAttribute('role','status');actions.replaceWith(done);
    window.SpontiGespeichert?.('Deine Bewertung wurde gespeichert.');
   }catch(error){
    status.textContent=window.SpontiErrors?.text(error)||error?.message||'Das hat gerade nicht geklappt. Bitte versuche es erneut.';
    status.hidden=false;send.disabled=cancel.disabled=false;send.textContent='Bewertung senden';
   }
  });
 });
}
window.SpontiBookingReview=booking;
})();
