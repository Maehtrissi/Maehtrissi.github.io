// Ticket als PDF: nach der Buchung (/buchung-erfolgreich, Gratisbuchung auf /buchung),
// über den Link in der Buchungsbestätigung (/ticket.html?t=...) und im Kundenkonto.
// Das PDF entsteht im Browser mit sponti-pdf.js, es wird nichts hochgeladen oder gespeichert.
(()=>{
 const URL_BASE='https://ehifskiigrfpxeiruyxr.supabase.co',KEY='sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy',ZONE='Europe/Zurich';
 const fmt=(d,o)=>new Intl.DateTimeFormat('de-CH',{timeZone:ZONE,...o}).format(new Date(d));
 const day=d=>fmt(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const time=d=>fmt(d,{hour:'2-digit',minute:'2-digit'});
 const chf=n=>new Intl.NumberFormat('de-CH',{style:'currency',currency:'CHF'}).format(Number(n||0));
 const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
 // Gleiche Kurzform wie auf der Stornoseite: die ersten 8 Zeichen der Buchungsnummer.
 const number=b=>clean(b.booking_number).slice(0,8).toUpperCase();
 const when=b=>{
  if(!b.starts_at)return 'Datum wird noch bekanntgegeben';
  let s=day(b.starts_at)+', '+time(b.starts_at);
  if(b.ends_at&&new Date(b.ends_at)>new Date(b.starts_at))s+=day(b.ends_at)===day(b.starts_at)?' bis '+time(b.ends_at):' Uhr bis '+day(b.ends_at)+', '+time(b.ends_at);
  return s+' Uhr';
 };
 // [Bezeichnung, Wert, ganze Breite]
 const facts=b=>{
  const q=Number(b.quantity)||1,venue=clean(b.venue),meeting=clean(b.meeting_point),rows=[];
  if(clean(b.guest_name))rows.push(['Name',clean(b.guest_name)]);
  rows.push(['Plätze',q===1?'1 Platz':q+' Plätze']);
  rows.push(['Ort',venue||'Wird noch bekanntgegeben',true]);
  if(meeting&&meeting!==venue)rows.push(['Treffpunkt',meeting,true]);
  if(clean(b.provider_name))rows.push(['Kursanbieter',clean(b.provider_name)]);
  if(clean(b.instructor))rows.push(['Kursleitung',clean(b.instructor)]);
  rows.push(['Preis',Number(b.total_chf)>0?chf(b.total_chf)+', bezahlt':'Kostenlos']);
  return rows;
 };
 async function load(args){
  const r=await fetch(URL_BASE+'/rest/v1/rpc/sponti_ticket_lookup',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw new Error('Ticket nicht verfügbar');
  return r.json();
 }
 const fileName=b=>{
  const t=clean(b.course_title).toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
  return 'sponti-ticket-'+(t||'kurs')+'.pdf';
 };
 /*DRAW*/
 // Verbindet einen Knopf mit dem Download, inkl. Ladezustand und Fehlermeldung.
 function bind(button,b,errorBox){
  button.addEventListener('click',async()=>{
   const label=button.textContent;button.disabled=true;button.textContent='Ticket wird erstellt …';if(errorBox)errorBox.hidden=true;
   try{await download(b);}
   catch(e){console.error('Ticket:',e);if(errorBox){errorBox.textContent='Das Ticket konnte nicht erstellt werden. Bitte versuche es nochmals.';errorBox.hidden=false;}}
   finally{button.disabled=false;button.textContent=label;}
  });
 }
 window.SpontiTicket={load,when,number,facts,fileName,download,bind};
})();
