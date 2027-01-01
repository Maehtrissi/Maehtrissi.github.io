/*
 * Kundenkonto: Zusätze zu den Buchungen und Favoriten.
 * - Pro Buchung: Ticket, Kurs ansehen, Route, Kalender, nochmals buchen, Beleg als PDF (window.SpontiBookingExtras)
 * - Meine Platzanfragen ansehen und abmelden, E-Mails zu Favoriten ein- und ausschalten (window.SpontiKundenExtras)
 * customer-account.js ruft beides auf, sobald die Buchungen geladen sind.
 */
(()=>{
'use strict';
const TZ='Europe/Zurich';
const day=v=>new Intl.DateTimeFormat('de-CH',{timeZone:TZ,weekday:'short',day:'numeric',month:'long',year:'numeric'}).format(new Date(v));
const time=v=>new Intl.DateTimeFormat('de-CH',{timeZone:TZ,hour:'2-digit',minute:'2-digit'}).format(new Date(v));
const chf=v=>'CHF '+Number(v).toFixed(2);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const link=(href,text,outside)=>{const a=el('a','booking-extra',text);a.href=href;if(outside){a.target='_blank';a.rel='noopener noreferrer';}return a;};
const button=(text,cls='booking-extra')=>{const b=el('button',cls,text);b.type='button';return b;};
const coursePage=id=>'/kurs.html?id='+encodeURIComponent(id);
const email=()=>{try{return JSON.parse(localStorage.getItem('sponti-customer-auth')||'null')?.user?.email||'';}catch{return '';}};

/* ---------- Pro Buchung ---------- */
function calendar(b){
 const entry=window.SpontiCourseCalendar?.build({id:b.course_id,title:b.course_title,starts_at:b.starts_at,ends_at:b.ends_at,venue:b.venue,
  description:'Gebucht über Sponti, Buchungsnummer '+b.id+'.'+(b.meeting_point?'\nTreffpunkt: '+b.meeting_point:'')});
 if(!entry)return null;
 const box=el('details','booking-calendar'),menu=el('div','booking-calendar-menu');
 box.append(el('summary','booking-extra','In Kalender eintragen'));
 const file=button('Apple & andere (.ics)','');
 file.addEventListener('click',()=>{window.SpontiCourseCalendar.ics(entry.event);box.open=false;});
 const outside=(href,text)=>{const a=link(href,text,true);a.className='';a.addEventListener('click',()=>{box.open=false;});return a;};
 menu.append(outside(entry.google,'Google Kalender'),outside(entry.outlook,'Outlook'),file);
 box.append(menu);
 return box;
}
document.addEventListener('click',e=>document.querySelectorAll('.booking-calendar[open]').forEach(d=>{if(!d.contains(e.target))d.open=false;}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.booking-calendar[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus();});});

window.SpontiBookingExtras=(b,item,group)=>{
 if(!b.course_id)return;
 const row=el('div','booking-extras'),coming=group==='upcoming'&&b.status==='confirmed';
 if(coming){
  if(window.SpontiTicket){
   const t=button('Ticket'),problem=el('p','booking-confirm');t.classList.add('is-main');problem.hidden=true;
   window.SpontiTicket.bind(t,{booking_number:b.id,guest_name:b.guest_name,quantity:b.quantity,total_chf:b.total,course_title:b.course_title,
    starts_at:b.starts_at,ends_at:b.ends_at,venue:b.venue,meeting_point:b.meeting_point,provider_name:b.provider_name},problem);
   row.append(problem,t);
  }
  if(b.course_open)row.append(link(coursePage(b.course_id),'Kurs ansehen'));
  if(b.venue&&!/^online/i.test(b.venue.trim()))row.append(link('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(b.venue),'Route',true));
  const c=calendar(b);if(c)row.append(c);
 }else if(group==='past'){
  if(b.next_course_id){
   const again=link(coursePage(b.next_course_id),'Nochmals buchen');again.classList.add('is-main');
   row.append(again,el('small','','Nächster Termin: '+day(b.next_starts_at)+', '+time(b.next_starts_at)+' Uhr'));
  }else if(b.provider_id)row.append(link('/anbieterprofil?id='+encodeURIComponent(b.provider_id),'Weitere Kurse von '+b.provider_name));
 }
 if(Number(b.total)>0&&['paid','refunded'].includes(b.payment_status)){
  const pdf=button('Beleg (PDF)');
  pdf.addEventListener('click',async()=>{pdf.disabled=true;try{await receipt(b);}catch{alert('Der Beleg konnte nicht erstellt werden. Bitte versuche es nochmals.');}finally{pdf.disabled=false;}});
  row.append(pdf);
 }
 if(row.childNodes.length)item.append(row);
};

/* ---------- Beleg ---------- */
async function receipt(b){
 const P=window.SpontiPdf,pdf=P.create({title:'Beleg '+b.course_title}),L=56,R=539,green='#103e31',grey='#5d6f68';
 const logo=await P.logo('#ffffff');
 pdf.image(logo,L,44,50,50);
 pdf.text(L+(logo?60:0),76,'Sponti',{size:22,bold:true,color:green});
 pdf.text(R,62,'Sponti Switzerland',{size:9,bold:true,color:grey,align:'right'});
 pdf.text(R,75,'Luca Tresch, Pfisternweg 3, 6340 Baar',{size:9,color:grey,align:'right'});
 pdf.text(R,88,'info@sponti-switzerland.ch',{size:9,color:grey,align:'right'});
 pdf.text(L,146,'Buchungs- und Zahlungsbeleg',{size:21,bold:true,color:green});
 const state={confirmed:'Bezahlt',refunded:'Storniert, Betrag erstattet',signed_off:'Abgemeldet, ohne Rückerstattung',course_cancelled:'Kurs abgesagt, Rückerstattung läuft'}[b.status]||'Storniert';
 const good=b.status==='confirmed',w=pdf.measure(state,10,true)+24;
 pdf.rect(L,162,w,23,{color:good?'#dcebd9':'#ffe8dd',radius:11.5});
 pdf.text(L+12,177,state,{size:10,bold:true,color:good?green:'#813b22'});
 let y=216;
 const row=(name,value)=>{if(!value)return;pdf.text(L,y,name,{size:10,color:grey});y=pdf.paragraph(L+130,y,value,R-L-130,{size:10.5,color:'#1f2f29',leading:15})+5;};
 const line=()=>{pdf.line(L,y-7,R,y-7);y+=13;};
 row('Gebucht von',[b.guest_name,email()].filter(Boolean).join('\n'));
 row('Gebucht am',b.booked_at?day(b.booked_at)+', '+time(b.booked_at)+' Uhr':'');
 row('Buchungsnummer',String(b.id));
 line();
 row('Kurs',b.course_title);
 row('Datum',day(b.starts_at)+', '+time(b.starts_at)+(b.ends_at?' bis '+time(b.ends_at):'')+' Uhr');
 row('Ort',b.venue);
 row('Kursanbieter',b.provider_name);
 y+=10;
 pdf.rect(L,y,R-L,26,{color:'#eef2e9',radius:6});
 const col=[L+12,350,440,R-12],head={size:9.5,bold:true,color:green};
 pdf.text(col[0],y+17,'Leistung',head).text(col[1],y+17,'Plätze',{...head,align:'right'}).text(col[2],y+17,'Preis pro Platz',{...head,align:'right'}).text(col[3],y+17,'Betrag',{...head,align:'right'});
 y+=46;
 const o={size:10.5,color:'#1f2f29',align:'right'};
 pdf.text(col[1],y,String(b.quantity),o).text(col[2],y,chf(b.price),o).text(col[3],y,chf(b.total),o);
 y=pdf.paragraph(col[0],y,'Teilnahme: '+b.course_title,215,{size:10.5,color:'#1f2f29',leading:15})+4;
 pdf.line(L,y,R,y,{color:'#103e31',width:1});
 y+=22;
 pdf.text(col[0],y,'Total',{size:13,bold:true,color:green}).text(col[3],y,chf(b.total),{size:13,bold:true,color:green,align:'right'});
 y+=21;
 pdf.text(col[0],y,b.status==='refunded'?'Online bezahlt und auf das gleiche Zahlungsmittel zurückerstattet':'Online bezahlt über Stripe',{size:10,color:grey});
 y+=44;
 const small={size:9,color:grey,leading:13.5};
 y=pdf.paragraph(L,y,'Die Leistung erbringt der genannte Kursanbieter. Sponti hat die Buchung vermittelt und die Zahlung im Namen und auf Rechnung des Kursanbieters entgegengenommen.',R-L,small)+5;
 y=pdf.paragraph(L,y,'Alle Beträge sind Endpreise in Schweizer Franken. Auf diesem Beleg wird keine Mehrwertsteuer separat ausgewiesen.',R-L,small);
 pdf.line(L,786,R,786);
 pdf.text(L,802,'Beleg erstellt am '+day(Date.now()),{size:9,color:grey}).text(R,802,'sponti-switzerland.ch',{size:9,color:grey,align:'right'});
 pdf.save('Sponti-Beleg-'+new Date(b.starts_at).toLocaleDateString('sv-SE',{timeZone:TZ})+'-'+String(b.id).slice(0,8)+'.pdf');
}

/* ---------- Meine Platzanfragen ---------- */
async function waitlist(client){
 const box=document.querySelector('[data-waitlist]');if(!box)return;
 const {data,error}=await client.rpc('customer_waitlist');
 const rows=!error&&Array.isArray(data)?data.filter(x=>x.course_id):[];
 box.hidden=!rows.length;
 const list=box.querySelector('ul');list.replaceChildren();
 for(const w of rows){
  const li=el('li'),offered=w.status==='offered',seats=w.quantity===1?'1 Platz':w.quantity+' Plätze';
  li.append(el('h4','',w.course_title),el('span','booking-state booking-state-'+(offered?'confirmed':'pending'),offered?'Platz für dich reserviert':'Auf der Warteliste'),
   el('p','',day(w.starts_at)+', '+time(w.starts_at)+' Uhr'+(w.venue?' · '+w.venue:'')+' · '+seats));
  const info=el('p','booking-meta',offered?'Reserviert bis '+day(w.offer_expires_at)+', '+time(w.offer_expires_at)+' Uhr. Danach geht der Platz an die nächste Person.'
   :(w.place===1?'Du bist als Nächstes dran.':'Du bist auf Platz '+w.place+' der Warteliste.')+' Wird ein Platz frei, bekommst du eine E-Mail.');
  const row=el('div','booking-extras');
  if(offered){const book=link(coursePage(w.course_id)+'&platz='+encodeURIComponent(w.offer_token),'Jetzt buchen');book.classList.add('is-main');row.append(book);}
  else row.append(link(coursePage(w.course_id),'Kurs ansehen'));
  const leave=button('Abmelden','booking-cancel');
  leave.addEventListener('click',()=>{
   const ask=el('p','booking-confirm',offered?'Reservierten Platz wirklich freigeben?':'Platzanfrage wirklich löschen?');
   const yes=button(offered?'Ja, freigeben':'Ja, löschen','booking-cancel is-danger'),no=button('Nein, behalten','booking-cancel is-ghost');
   no.addEventListener('click',()=>{row.replaceChildren(...before);leave.focus();});
   yes.addEventListener('click',async()=>{
    yes.disabled=no.disabled=true;
    const {data:r,error:e}=await client.rpc('customer_leave_waitlist',{p_id:w.id});
    if(e||!r?.ok){ask.textContent=r?.message||'Das hat nicht geklappt. Bitte versuche es nochmals.';yes.disabled=no.disabled=false;return;}
    window.SpontiGespeichert?.('Deine Platzanfrage ist gelöscht.');void waitlist(client);
   });
   const before=[...row.childNodes];row.replaceChildren(ask,yes,no);no.focus();
  });
  row.append(leave);li.append(info,row);list.append(li);
 }
}

/* ---------- E-Mails zu Favoriten ---------- */
// Vorerst ausgeschaltet (Luca, 01.01.2027), der Schalter bleibt verborgen. Wieder einschalten: auf false setzen
// und in Supabase den Trigger sponti_favorite_events auf public.courses aktivieren.
const FAVORITE_MAILS_PAUSED=true;
async function alerts(client){
 if(FAVORITE_MAILS_PAUSED)return;
 const box=document.querySelector('[data-favorite-alerts]');if(!box)return;
 const input=box.querySelector('input'),{data,error}=await client.rpc('sponti_favorite_alerts');
 if(error||typeof data!=='boolean'){box.hidden=true;return;}
 input.checked=data;box.hidden=false;
 input.onchange=async()=>{
  const on=input.checked;input.disabled=true;
  const r=await client.rpc('sponti_favorite_alerts',{p_enabled:on});
  input.disabled=false;
  const note=box.querySelector('[role="status"]');note.textContent='';
  if(r.error){input.checked=!on;note.textContent='Das konnte nicht gespeichert werden. Bitte versuche es nochmals.';return;}
  window.SpontiGespeichert?.(on?'Gespeichert. Du bekommst E-Mails zu deinen Favoriten.':'Gespeichert. Du bekommst keine E-Mails mehr zu deinen Favoriten.');
 };
}
window.SpontiKundenExtras=client=>{void waitlist(client).catch(()=>{});void alerts(client).catch(()=>{});};

/* Abmeldelink aus der E-Mail: /profil?favoriten_abmelden=TOKEN, ohne Anmeldung */
const token=new URLSearchParams(location.search).get('favoriten_abmelden');
if(/^[0-9a-f-]{36}$/i.test(token||'')){
 const note=el('p','account-notice','Einen Moment …');note.setAttribute('role','status');
 document.querySelector('[data-customer-account]')?.prepend(note);
 const key='sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';
 fetch('https://ehifskiigrfpxeiruyxr.supabase.co/rest/v1/rpc/sponti_favorite_alerts_off',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_token:token})})
  .then(async r=>{if(!r.ok)throw 0;const ok=await r.json();
   note.textContent=ok?'Erledigt. Du bekommst keine E-Mails mehr zu deinen Favoriten.':'Dieser Abmeldelink ist nicht mehr gültig. Du kannst die E-Mails im Kundenkonto unter «Favoriten» ausschalten.';
   history.replaceState(null,'',location.pathname);})
  .catch(()=>{note.textContent='Das Abmelden hat gerade nicht geklappt. Bitte öffne den Link nochmals.';});
}

/* ---------- Menü: vier Bereiche, die Reiter eines Bereichs stehen oben ----------
 * Links und Knöpfe klicken weiterhin auf [data-cboard-tab]; Menü und Reiterzeile richten sich danach. */
const root=document.querySelector('.sponti-dashboard-layout');
if(root){
 const areas=[...root.querySelectorAll('[data-cboard-area]')],main=a=>root.querySelector('[data-cboard-group="'+a.dataset.cboardArea+'"]');
 const sync=()=>{const active=root.querySelector('[data-cboard-tab][aria-pressed="true"]');
  areas.forEach(a=>{const open=!!active&&a.contains(active);a.hidden=!open;main(a).setAttribute('aria-pressed',String(open));});};
 areas.forEach(a=>main(a).addEventListener('click',()=>a.querySelector('[data-cboard-tab]').click()));
 const watch=new MutationObserver(sync);
 root.querySelectorAll('[data-cboard-tab]').forEach(t=>watch.observe(t,{attributes:true,attributeFilter:['aria-pressed']}));
 sync();
}
})();
