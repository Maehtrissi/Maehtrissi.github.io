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
 // Zeichnet das Ticket oben auf eine A4-Seite, damit es auch ausgedruckt und gefaltet passt.
 async function build(b){
  const P=window.SpontiPdf;if(!P)throw new Error('sponti-pdf.js fehlt');
  const GREEN='#15574e',INK='#19342d',MUTED='#5e746b',SAGE='#f1f5ef',LINE='#dfe5db';
  const pdf=P.create({title:'Ticket: '+clean(b.course_title)}),x=48,w=pdf.width-96,pad=30,inner=w-pad*2,left=x+pad;
  const titleLines=P.wrap(clean(b.course_title)||'Dein Kurs',inner,25,true).slice(0,4);
  const whenLines=P.wrap(when(b),inner,14,false);
  const headH=104+titleLines.length*31+whenLines.length*20;
  // Angaben zuerst ausmessen: zwei Spalten, lange Werte über die ganze Breite.
  const colW=(inner-24)/2,rows=[];
  for(const [label,value,wide] of facts(b)){
   const full=!!wide||P.measure(value,13,true)>colW,lines=P.wrap(value,full?inner:colW,13,true),last=rows[rows.length-1];
   if(!full&&last&&!last.full&&last.cells.length===1)last.cells.push({label,lines});
   else rows.push({full,cells:[{label,lines}]});
  }
  const rowH=r=>34+Math.max(...r.cells.map(c=>c.lines.length))*17;
  const bodyH=26+rows.reduce((s,r)=>s+rowH(r),0)+92;
  const top=48;let y=top;
  pdf.rect(x,top,w,headH+bodyH,{color:'#ffffff',stroke:LINE,width:1,radius:20});
  pdf.rect(x,top,w,headH,{color:GREEN,radius:20});pdf.rect(x,top+headH-24,w,24.6,{color:GREEN});
  const logo=await P.logo(GREEN);
  if(logo)pdf.image(logo,left,top+24,40,40);
  pdf.text(left+(logo?50:0),top+50,'Sponti',{size:18,bold:true,color:'#ffffff'});
  pdf.text(x+w-pad,top+49,'Ticket',{size:14,color:'#ffffff',align:'right'});
  y=top+102;
  for(const l of titleLines){pdf.text(left,y,l,{size:25,bold:true,color:'#ffffff'});y+=31;}
  y-=4;for(const l of whenLines){pdf.text(left,y,l,{size:14,color:'#ffffff'});y+=20;}
  y=top+headH+36;
  for(const r of rows){
   r.cells.forEach((c,i)=>{const cx=left+i*(colW+24);pdf.text(cx,y,c.label,{size:10,color:MUTED});c.lines.forEach((l,j)=>pdf.text(cx,y+18+j*17,l,{size:13,bold:true,color:INK}));});
   y+=rowH(r);
  }
  y-=8;
  pdf.rect(left,y,inner,64,{color:SAGE,radius:12});
  pdf.text(x+w/2,y+22,'Buchungsnummer',{size:10,color:MUTED,align:'center'});
  pdf.text(x+w/2,y+47,number(b),{size:22,bold:true,color:INK,align:'center'});
  y=top+headH+bodyH+30;
  y=pdf.paragraph(x,y,'Zeig dieses Ticket vor Ort auf dem Handy oder ausgedruckt. Bitte sei rechtzeitig da.',w,{size:11,color:INK,leading:16});
  y=pdf.paragraph(x,y+4,'Stand: '+fmt(Date.now(),{day:'numeric',month:'long',year:'numeric'})+'. Wird der Kurs verschoben oder abgesagt, informieren wir dich per E-Mail. Nach einer Stornierung ist das Ticket ungültig.',w,{size:10,color:MUTED,leading:15});
  pdf.paragraph(x,y+4,'Vollständige Buchungsnummer: '+clean(b.booking_number)+'. Fragen? info@sponti-switzerland.ch',w,{size:10,color:MUTED,leading:15});
  return pdf;
 }
 async function download(b){(await build(b)).save(fileName(b));}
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
