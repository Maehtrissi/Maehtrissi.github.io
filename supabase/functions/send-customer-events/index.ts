import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.117.2";
import {layout,p,hello,courseCard,button,buttons,details,callout,list,small,link,heading,esc,toText,MAIL} from "./sponti-mail.ts";
// Version 14: Mails zu Favoriten (fast voll, neuer Termin, verschoben); Inhalt kommt geprüft aus sponti_favorite_mail_payload.
// Version 12: Verschiebungsmail nennt altes und neues Datum (und den alten Ort), danach kostenlos stornierbar bis Kursbeginn; Absagemail auch bei wieder veröffentlichtem Kurs, wenn die Buchung schon storniert ist.
// Version 10: Erinnerungen und Kursänderung mit persönlichem Link zur Online-Storno-Seite statt «gib uns Bescheid».
// Version 6: alle Kundenmails im einheitlichen Sponti-Design (keine Resend-Vorlagen mehr), mit Klartext-Version.
// Version 5: account_deleted mit Anbieter-Variante (event_key provider:...).
// Version 4: zusätzlich course_changed, waitlist_expired, account_deleted, newsletter_subscribed;
// booking_cancelled mit eigenem HTML in drei Varianten (rückerstattet, ohne Rückerstattung, Gratiskurs).
const tokenHash="75d5d822f75aaefe45cd34b1f119fbae8d8f35a3cd0c7fcb49e67f0a460021ed";
const alias:Record<string,string>={
 reminder_24h:"sponti-customer-reminder-24h",
 reminder_12h:"sponti-customer-reminder-12h",
 course_cancelled:"sponti-customer-course-cancelled",
 review_request:"sponti-customer-review"
};
const SITE="https://www.sponti-switzerland.ch";
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
async function sha256(str:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(str)))).map(n=>n.toString(16).padStart(2,"0")).join("");}
const dateTime=(date:string|Date)=>new Intl.DateTimeFormat("de-CH",{dateStyle:"full",timeStyle:"short",timeZone:"Europe/Zurich"}).format(new Date(date))+" Uhr";
const money=(value:unknown)=>new Intl.NumberFormat("de-CH",{style:"currency",currency:"CHF"}).format(Number(value||0));
const places=(n:number)=>n===1?"1 Platz":n+" Plätze";

const first=(v:unknown)=>String(v||"").trim().split(/\s+/)[0]||"";
const courseUrl=(id:string)=>SITE+"/kurs.html?id="+encodeURIComponent(id);
const AGB=(anchor="")=>`<a href="${SITE}/agb${anchor}" style="color:#155047;font-weight:bold">AGB von Sponti</a>`;

function waitlistMail(kind:string,w:any,c:any){
 const title=String(c.title||"Kurs");
 const when=dateTime(c.starts_at);
 const venue=String(c.venue||"Wird bekanntgegeben");
 const leave=SITE+"/kurs.html?id="+encodeURIComponent(c.id)+"&warteliste_abmelden="+encodeURIComponent(w.leave_token);
 if(kind==="waitlist_joined"){
  return {subject:"Deine Platzanfrage für «"+title.slice(0,80)+"»",html:layout(
   hello(first(w.guest_name))+
   p(`Danke für deine Anfrage. Der Kurs ist zurzeit ausgebucht – du stehst jetzt auf der Warteliste.`)+
   details([["Kurs",title],["Datum",when],["Ort",venue],["Angefragt",places(Number(w.quantity||1))]])+
   heading("So geht es weiter")+
   list([`Wird ein Platz frei, <strong>reservieren wir ihn automatisch</strong> für dich.`,`Du bekommst sofort eine E-Mail mit deinem persönlichen Buchungslink.`,`Erst mit der Buchung über diesen Link ist dein Platz verbindlich – bis dahin bezahlst du nichts.`])+
   small(`Du brauchst den Platz nicht mehr? ${link(leave,"Platzanfrage löschen")}`),
   {eyebrow:"Warteliste",title:"Du stehst auf der Warteliste",preheader:"Wir melden uns, sobald für «"+title+"» ein Platz frei wird."})};
 }
 const q=Number(w.held_quantity||1);
 const bookLink=SITE+"/kurs.html?id="+encodeURIComponent(c.id)+"&platz="+encodeURIComponent(w.offer_token);
 return {subject:"Ein Platz ist frei: «"+title.slice(0,80)+"»",html:layout(
  hello(first(w.guest_name))+
  p(`Gute Nachrichten: Für deinen Wunschkurs ist ${q===1?"ein Platz":esc(q+" Plätze")} frei geworden. Wir haben ${q===1?"ihn":"sie"} exklusiv für dich reserviert.`)+
  details([["Kurs",title],["Datum",when],["Ort",venue],["Reserviert",places(q)]])+
  callout(`Danach geben wir den Platz an die nächste Person auf der Warteliste weiter.`,{tone:"warn",title:"Reserviert bis "+dateTime(w.offer_expires_at)})+
  buttons(button(bookLink,"Jetzt Platz buchen"))+
  small(`Es gelten die ${AGB()}, insbesondere die kostenlose Stornierung bis 24 Stunden vor Kursbeginn. Du möchtest den Platz nicht? ${link(leave,"Platz freigeben")}`),
  {eyebrow:"Platz frei",title:"Dein Platz ist reserviert",intro:esc(title)+" · "+esc(when),preheader:"Reserviert bis "+dateTime(w.offer_expires_at)+" – jetzt buchen."})};
}

const UNSUB="https://ehifskiigrfpxeiruyxr.supabase.co/functions/v1/sponti-email-unsubscribe";
function bookingRows(b:any,c:any,dateLabel="Datum"):Array<[string,string]>{
 return [["Kurs",String(c.title||"Kurs")],[dateLabel,dateTime(c.starts_at)],["Ort",String(c.venue||"Wird bekanntgegeben")],["Plätze",places(Number(b.quantity||1))],["Buchungsnummer",String(b.id)]];
}

function cancellationMail(b:any,c:any){
 const title=String(c.title||"Kurs");
 const rows=bookingRows(b,c);
 const free=Number(b.total_chf||0)<=0;
 const refunded=b.payment_status==="refunded"||b.booking_status==="refunded";
 const more=p("Vielleicht passt ja ein anderer Termin?")+buttons(button(SITE+"/kurse","Weitere Kurse entdecken"));
 if(free){
  return {subject:"Deine Buchung wurde storniert: «"+title.slice(0,80)+"»",html:layout(
   hello(first(b.guest_name))+p("Deine Buchung wurde storniert. Der Kurs war kostenlos, es fallen also keine Kosten an.")+details(rows)+more,
   {eyebrow:"Storniert",title:"Deine Buchung ist storniert",preheader:"Keine Kosten – der Kurs war gratis."})};
 }
 if(refunded){
  return {subject:"Storniert und rückerstattet: «"+title.slice(0,80)+"»",html:layout(
   hello(first(b.guest_name))+p(`Deine Buchung wurde storniert. Wir haben dir den vollen Betrag von <strong>${esc(money(b.total_chf))}</strong> zurückerstattet.`)+details(rows)+
   callout("Die Rückerstattung geht auf das Zahlungsmittel, mit dem du bezahlt hast. Je nach Bank oder Kartenherausgeber dauert es ein paar Tage, bis du den Betrag siehst.",{tone:"info",title:"Rückerstattung unterwegs"})+more,
   {eyebrow:"Storniert & rückerstattet",title:"Dein Geld ist unterwegs",intro:esc(money(b.total_chf))+" gehen zurück auf dein Zahlungsmittel.",preheader:"Wir haben dir "+money(b.total_chf)+" zurückerstattet."})};
 }
 return {subject:"Deine Buchung wurde storniert: «"+title.slice(0,80)+"»",html:layout(
  hello(first(b.guest_name))+p("Deine Buchung wurde storniert.")+details(rows)+
  callout(`Da die Stornierung weniger als 24 Stunden vor Kursbeginn erfolgt ist, gibt es gemäss den ${AGB("#ziffer-4")} leider keine Rückerstattung. Dein Platz wird wieder freigegeben und kann von jemand anderem gebucht werden.`,{tone:"warn",title:"Keine Rückerstattung"})+
  p("Hast du Fragen dazu? Antworte einfach auf diese E-Mail."),
  {eyebrow:"Storniert",title:"Deine Buchung ist storniert",preheader:"Stornierung weniger als 24 Stunden vor Kursbeginn."})};
}
function courseChangedMail(b:any,c:any,cancelUrl="",before:{starts_at?:string|null,venue?:string|null}={}){
 const title=String(c.title||"Kurs");
 const venue=String(c.venue||"Wird bekanntgegeben");
 const start=new Date(c.starts_at).getTime();
 const known=Boolean(before.starts_at);
 const moved=known&&new Date(before.starts_at!).getTime()!==start;
 const oldVenue=String(before.venue||"").trim();
 const newPlace=known&&oldVenue!==""&&oldVenue!==String(c.venue||"").trim();
 const free=Number(b.total_chf||0)<=0;
 // Nach einer Verschiebung gilt volle Rückerstattung bis Kursbeginn (AGB 4.4). Wurde nur der Ort geändert, gibt es unter 24 Stunden online keine.
 const late=!moved&&!free&&start-Date.now()<24*3600000;
 const online=late?"":cancelUrl;
 const rows:Array<[string,string]>=[
  ...(moved?[["Bisheriges Datum",dateTime(before.starts_at!)] as [string,string]]:[]),
  [moved||!known?"Neues Datum":"Datum (unverändert)",dateTime(c.starts_at)],
  ...(newPlace?[["Bisheriger Ort",oldVenue] as [string,string]]:[]),
  [newPlace?"Neuer Ort":"Ort",venue],["Treffpunkt",String(c.meeting_point||c.venue||"Siehe Kursbeschreibung")],["Plätze",places(Number(b.quantity||1))],["Buchungsnummer",String(b.id)]];
 const amount=money(b.total_chf);
 const help=moved?"<strong>Der neue Termin passt:</strong> Du musst nichts tun, dein Platz ist reserviert.<br><strong>Er passt nicht:</strong> "+(online?"Storniere online bis zum Kursbeginn. ":"Antworte einfach auf diese E-Mail. ")+(free?"Der Kurs ist gratis, es entstehen keine Kosten.":"Du bekommst den vollen Betrag von "+esc(amount)+" automatisch zurück.")
  :free?(online?"Du kannst deine Buchung online stornieren. Der Kurs ist kostenlos, es entstehen keine Kosten.":"Antworte einfach auf diese E-Mail, dann stornieren wir deine Buchung.")
  :online?"Du kannst deine Buchung online stornieren. Klick dafür auf «Online stornieren». Wenn du wegen der Änderung nicht teilnehmen kannst und online keine Rückerstattung angeboten wird, antworte auf diese E-Mail. Dann bekommst du den vollen Betrag trotzdem zurück."
  :"Antworte einfach auf diese E-Mail. Du bekommst den vollen Betrag zurück.";
 return {subject:(moved?"Dein Kurs wurde verschoben: «":"Änderung bei deinem Kurs «")+title.slice(0,80)+"»",html:layout(
  hello(first(b.guest_name))+p(moved?`Dein gebuchter Kurs <strong>${esc(title)}</strong> wurde verschoben. Deine Buchung bleibt gültig und gilt automatisch für den neuen Termin.`:`Bei deinem gebuchten Kurs <strong>${esc(title)}</strong> hat sich etwas geändert. Bitte prüfe die neuen Angaben:`)+
  details(rows)+
  callout(help,{tone:"info",title:moved?"Du entscheidest":"Passt dir der neue Termin oder Ort nicht?"})+
  buttons(button(courseUrl(c.id),"Kurs ansehen"),...(online?[button(online,moved?"Kostenlos stornieren":"Online stornieren","secondary")]:[])),
  {eyebrow:moved?"Kurs verschoben":"Kurs geändert",title:moved?"Dein Kurs hat ein neues Datum":"Neue Angaben zu deinem Kurs",intro:esc(title),preheader:"Neu: "+dateTime(c.starts_at)+(newPlace?", "+venue:"")})};
}
function waitlistExpiredMail(w:any,c:any){
 const title=String(c.title||"Kurs");
 return {subject:"Deine Reservierung ist abgelaufen: «"+title.slice(0,80)+"»",html:layout(
  hello(first(w.guest_name))+p(`Der für dich reservierte Platz bei <strong>${esc(title)}</strong> am ${esc(dateTime(c.starts_at))} wurde nicht rechtzeitig gebucht. Deshalb haben wir ihn an die nächste Person auf der Warteliste weitergegeben.`)+
  p("Wenn du doch noch mitmachen möchtest, schau auf der Kursseite nach. Vielleicht ist wieder etwas frei, oder du stellst eine neue Platzanfrage.")+
  buttons(button(courseUrl(c.id),"Zum Kurs")),
  {eyebrow:"Warteliste",title:"Deine Reservierung ist abgelaufen",preheader:"Der Platz ging an die nächste Person auf der Warteliste."})};
}
function accountDeletedMail(provider=false){
 return {subject:provider?"Dein Sponti-Anbieterkonto wurde gelöscht":"Dein Sponti-Konto wurde gelöscht",html:layout(
  hello("")+p(provider?"Wie gewünscht haben wir dein Anbieterkonto bei Sponti gelöscht. Dein Profil und deine Kurse sind nicht mehr öffentlich sichtbar. Bereits bezahlte Buchungen und offene Auszahlungen werden ordnungsgemäss abgewickelt.":"Wie gewünscht haben wir dein Sponti-Konto gelöscht. Deine Profilangaben, Favoriten und Benachrichtigungen sind entfernt.")+
  callout(`Buchungs- und Zahlungsbelege müssen wir aus gesetzlichen Gründen noch eine Zeit lang aufbewahren. Mehr dazu in unserer <a href="${SITE}/datenschutz" style="color:#155047;font-weight:bold">Datenschutzerklärung</a>.`,{tone:"neutral"})+
  p("Schade, dass du gehst. Du kannst jederzeit wieder ein neues Konto erstellen"+(provider?".":" oder als Gast buchen."))+
  small(`Du hast die Löschung nicht selbst veranlasst? Dann melde dich bitte sofort unter <a href="mailto:${MAIL}" style="color:#155047">${MAIL}</a>.`),
  {eyebrow:"Konto gelöscht",title:"Dein Konto wurde gelöscht",audience:provider?"anbieter":"kunde",preheader:"Bestätigung der Kontolöschung."})};
}
function newsletterMail(m:any){
 const both=m.newsletter&&m.weekly_courses;
 const what=both?"den Sponti Newsletter und die wöchentlichen Kurstipps":m.newsletter?"den Sponti Newsletter":"die wöchentlichen Kurstipps";
 const links:Array<string>=[];
 if(m.newsletter)links.push(`<a href="${esc(UNSUB+"?token="+encodeURIComponent(m.unsubscribe_token)+"&kind=newsletter")}" style="color:#5d6f68">Newsletter abbestellen</a>`);
 if(m.weekly_courses)links.push(`<a href="${esc(UNSUB+"?token="+encodeURIComponent(m.unsubscribe_token)+"&kind=weekly_courses")}" style="color:#5d6f68">Kurstipps abbestellen</a>`);
 return {subject:"Angemeldet: Sponti-News",html:layout(
  hello("")+p(`Danke! Du erhältst ab jetzt ${what}. Anpassen kannst du das jederzeit in deinem ${link(SITE+"/profil","Profil")}.`),
  {preheader:"Du hast "+what+" abonniert.",footerExtra:links.join(" · ")})};
}

function favoriteMail(f:any){
 const title=String(f.title||"Kurs");
 const short="«"+title.slice(0,80)+"»";
 const off=SITE+"/profil?favoriten_abmelden="+encodeURIComponent(f.token);
 const footerExtra=`Du erhältst diese E-Mail, weil du Nachrichten zu deinen Favoriten eingeschaltet hast. <a href="${esc(off)}" style="color:#5d6f68">Abschalten</a>`;
 const rows:Array<[string,string]>=[["Kurs",title],["Datum",dateTime(f.starts_at)],["Ort",String(f.venue||"Wird bekanntgegeben")],["Preis",Number(f.price)>0?money(f.price)+" pro Platz":"Kostenlos"]];
 if(f.kind==="favorite_low"){
  const left=Number(f.seats)===1?"nur noch 1 Platz":"nur noch "+Number(f.seats)+" Plätze";
  return {off,subject:"Fast voll: "+short,html:layout(
   hello(first(f.first_name))+p(`Bei deinem gemerkten Kurs ${Number(f.seats)===1?"ist":"sind"} <strong>${left}</strong> frei.`)+details(rows)+buttons(button(courseUrl(f.id),"Platz sichern")),
   {eyebrow:"Dein Favorit",title:"Fast voll",intro:esc(title),preheader:left+" frei, "+dateTime(f.starts_at),footerExtra})};
 }
 if(f.kind==="favorite_moved"){
  return {off,subject:"Neues Datum: "+short,html:layout(
   hello(first(f.first_name))+p("Dein gemerkter Kurs findet an einem anderen Datum statt.")+
   details([["Kurs",title],["Bisheriges Datum",dateTime(f.previous_starts_at)],["Neues Datum",dateTime(f.starts_at)],["Ort",String(f.venue||"Wird bekanntgegeben")]])+buttons(button(courseUrl(f.id),"Kurs ansehen")),
   {eyebrow:"Dein Favorit",title:"Neues Datum",intro:esc(title),preheader:"Neu: "+dateTime(f.starts_at),footerExtra})};
 }
 const dates:Array<any>=Array.isArray(f.dates)?f.dates:[];
 return {off,subject:"Neuer Termin: "+short,html:layout(
  hello(first(f.first_name))+p("Für einen Kurs aus deinen Favoriten gibt es einen neuen Termin. Das sind die nächsten Daten mit freien Plätzen:")+
  dates.map(d=>courseCard({title:dateTime(d.starts_at),meta:[String(d.venue||""),places(Number(d.seats))+" frei"].filter(Boolean).join(" · "),href:courseUrl(d.id),cta:"Termin ansehen"})).join(""),
  {eyebrow:"Dein Favorit",title:"Neuer Termin",intro:esc(title),preheader:dates[0]?"Nächster Termin: "+dateTime(dates[0].starts_at):"",footerExtra})};
}

// Früher Resend-Vorlagen – jetzt im einheitlichen Sponti-Design.
function bookingEventMail(kind:string,b:any,c:any,v:Record<string,string>){
 const title=String(c.title||"Kurs");
 const rows:Array<[string,string]>=[["Kurs",title],["Datum und Uhrzeit",v.COURSE_DATETIME],["Ort",v.COURSE_VENUE]];
 if(v.MEETING_POINT&&v.MEETING_POINT!==v.COURSE_VENUE)rows.push(["Treffpunkt",v.MEETING_POINT]);
 rows.push(["Plätze",places(Number(b.quantity||1))],["Buchungsnummer",v.BOOKING_NUMBER]);
 if(kind==="reminder_24h"||kind==="reminder_12h"){
  const h24=kind==="reminder_24h";
  const info=c.additional_info?callout(esc(String(c.additional_info)).replace(/\n/g,"<br>"),{tone:"neutral",title:"Hinweise der Kursleitung"}):"";
  return {subject:(h24?"Morgen ist es so weit: ":"Bald geht’s los: ")+"«"+title.slice(0,80)+"»",html:layout(
   hello(v.CUSTOMER_NAME)+p(h24?"Kleine Erinnerung: Dein Kurs findet <strong>morgen</strong> statt. Hier nochmals alles Wichtige auf einen Blick:":"Nur noch wenige Stunden bis zu deinem Kurs! Hier nochmals alles Wichtige auf einen Blick:")+
   details(rows)+info+
   heading("Gut vorbereitet")+
   list(["Plane etwas Zeit ein, damit du entspannt und pünktlich vor Ort bist.","Ob eine verspätete Teilnahme noch möglich ist, entscheidet die Kursleitung.",(h24?(v.MOVED?"Der Kurs wurde verschoben, darum kannst du bis zum Kursbeginn kostenlos stornieren. ":"Kostenlos stornieren ist jetzt nicht mehr möglich. Kannst du trotzdem nicht? "):v.MOVED?"":"Kannst du nicht teilnehmen? ")+(v.CANCEL_URL&&v.MOVED?"Storniere "+link(v.CANCEL_URL,"hier online")+", wenn dir der neue Termin nicht passt.":v.CANCEL_URL?"Melde dich "+link(v.CANCEL_URL,"hier online ab")+", damit jemand anderes deinen Platz bekommt.":"Gib uns kurz Bescheid, damit jemand anderes deinen Platz bekommt.")])+
   buttons(button(courseUrl(c.id),"Kursdetails ansehen"),button("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(String(c.venue||"")),"Route planen","secondary"),...(v.CANCEL_URL?[button(v.CANCEL_URL,v.MOVED?"Kostenlos stornieren":"Online abmelden","secondary")]:[]))+
   p("Wir wünschen dir viel Spass!"),
   {eyebrow:h24?"Morgen":"Heute",title:h24?"Morgen ist es so weit":"Gleich geht’s los",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:title+" – "+v.COURSE_DATETIME+", "+v.COURSE_VENUE})};
 }
 if(kind==="review_request"){
  return {subject:"Wie war «"+title.slice(0,80)+"»?",html:layout(
   hello(v.CUSTOMER_NAME)+p(`Wir hoffen, du hattest eine tolle Zeit bei <strong>${esc(title)}</strong>! Magst du kurz erzählen, wie es war?`)+
   p("Deine Bewertung dauert nur eine Minute und hilft anderen, den passenden Kurs zu finden. Und der Kursleitung zeigt sie, was gut ankommt.")+
   buttons(button(v.REVIEW_URL,"Jetzt bewerten"))+
   small("Bewerten können nur Personen, die den Kurs tatsächlich gebucht haben. Dein persönlicher Link gilt nur für diese Buchung."),
   {eyebrow:"Deine Meinung zählt",title:"Wie war dein Kurs?",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:"Eine Minute für deine Bewertung."})};
 }
 // course_cancelled
 const refunded=b.payment_status==="refunded";
 const free=Number(b.total_chf||0)<=0;
 return {subject:"Kurs abgesagt: «"+title.slice(0,80)+"»",html:layout(
  hello(v.CUSTOMER_NAME)+p(`Leider müssen wir dir mitteilen, dass der Kurs <strong>${esc(title)}</strong> abgesagt wurde. Das tut uns sehr leid.`)+
  details(rows)+
  callout(esc(v.REFUND_MESSAGE),{tone:refunded||free?"info":"warn",title:free?"Keine Kosten":refunded?"Volle Rückerstattung":"Rückerstattung"})+
  p("Vielleicht findest du einen anderen Termin, der dir passt:")+buttons(button(SITE+"/kurse","Weitere Kurse entdecken")),
  {eyebrow:"Kurs abgesagt",title:"Dein Kurs wurde abgesagt",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:free?"Der Kurs wurde abgesagt.":"Der Kurs wurde abgesagt – Infos zur Rückerstattung."})};
}

async function sendHtml(key:string,jobId:string,to:string,mail:{subject:string,html:string},extraHeaders?:Record<string,string>){
 const r=await fetch("https://api.resend.com/emails",{method:"POST",
  headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"sponti-customer-event-v1/"+jobId},
  body:JSON.stringify({from:"Sponti <info@sponti-switzerland.ch>",reply_to:"info@sponti-switzerland.ch",to:[to],subject:mail.subject,html:mail.html,text:toText(mail.html),...(extraHeaders?{headers:extraHeaders}:{})}),
  signal:AbortSignal.timeout(15000)});
 if(r.ok){const result=await r.json();if(typeof result.id!=="string")throw Error("Missing delivery id");return {state:"sent",id:result.id as string,reason:""};}
 return {state:([409,429].includes(r.status)||r.status>=500)?"pending":"failed",id:null,reason:"Resend HTTP "+r.status};
}
// Persönlicher Link zur Online-Storno-Seite; leer, wenn kein Token erstellt werden konnte (dann bleibt der Text «gib uns Bescheid»).
async function cancelLink(db:any,bookingId:string){
 try{const {data,error}=await db.rpc("sponti_issue_cancel_token",{p_booking_id:bookingId});
  return !error&&typeof data==="string"&&/^[0-9a-f]{48}$/.test(data)?SITE+"/stornieren.html?t="+data:"";}catch{return "";}
}
const validEmail=(v:unknown)=>typeof v==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer /i,"").trim();
 if(!/^[a-f0-9]{64}$/.test(token)||await sha256(token)!==tokenHash)return reply({error:"Unauthorized"},401);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:key,error:keyError}=await db.rpc("welcome_mail_sending_key");
  if(keyError||typeof key!=="string"||!key)return reply({error:"Email service unavailable"},503);
  const {data:jobs,error:claimError}=await db.rpc("claim_customer_event_emails");
  if(claimError)throw Error("Claim failed: "+claimError.code);
  let sent=0,failed=0,skipped=0;
  for(const job of (Array.isArray(jobs)?jobs:[])){
   let state="pending",reason="",mailId:null|string=null;
   try{
    if(job.kind==="account_deleted"){
     if(!validEmail(job.recipient_email)){state="cancelled";reason="Invalid recipient";skipped++;}
     else{const res=await sendHtml(key,job.id,job.recipient_email,accountDeletedMail(String(job.event_key||"").startsWith("provider:")));state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;}
    }else if(String(job.kind).startsWith("favorite_")){
     const {data:f,error:fErr}=await db.rpc("sponti_favorite_mail_payload",{p_id:job.id});
     if(fErr)throw Error("Favorite payload failed");
     if(!f||!validEmail(f.email)){state="cancelled";reason="Favorite alert no longer eligible";skipped++;}
     else{const mail=favoriteMail(f);const res=await sendHtml(key,job.id,f.email,mail,{"List-Unsubscribe":"<"+mail.off+">"});state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;}
    }else if(job.kind==="newsletter_subscribed"){
     const {data:m,error:mErr}=await db.schema("private").from("sponti_customer_marketing_preferences")
      .select("email,newsletter,weekly_courses,unsubscribe_token").eq("user_id",job.user_id).maybeSingle();
     const ok=Boolean(m&&!mErr&&(m.newsletter||m.weekly_courses)&&validEmail(job.recipient_email)
      &&String(m.email||"").trim().toLowerCase()===job.recipient_email.trim().toLowerCase()&&m.unsubscribe_token);
     if(!ok){state="cancelled";reason="Subscription no longer active";skipped++;}
     else{const res=await sendHtml(key,job.id,job.recipient_email,newsletterMail(m));state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;}
    }else if(job.kind==="waitlist_expired"){
     const {data:w}=await db.from("course_waitlist").select("id,course_id,guest_name,guest_email,status").eq("id",job.waitlist_id).maybeSingle();
     const {data:c}=await db.from("courses").select("id,title,starts_at,status,archived_at").eq("id",job.course_id).maybeSingle();
     const ok=Boolean(w&&c&&w.course_id===c.id&&w.status==="expired"&&c.archived_at===null&&c.status==="published"
      &&new Date(c.starts_at).getTime()>Date.now()&&validEmail(job.recipient_email)
      &&job.recipient_email.trim().toLowerCase()===String(w.guest_email||"").trim().toLowerCase());
     if(!ok){state="cancelled";reason="Waitlist entry no longer eligible";skipped++;}
     else{const res=await sendHtml(key,job.id,job.recipient_email,waitlistExpiredMail(w,c));state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;}
    }else if(job.kind==="booking_cancelled"||job.kind==="course_changed"){
     const {data:b}=await db.from("course_checkout_bookings")
      .select("id,course_id,guest_name,guest_email,quantity,total_chf,booking_status,payment_status").eq("id",job.booking_id).maybeSingle();
     const {data:c}=await db.from("courses")
      .select("id,title,starts_at,venue,meeting_point,status,archived_at").eq("id",job.course_id).maybeSingle();
     const {data:qa}=await db.schema("private").from("sponti_stripe_qa_courses").select("course_id").eq("course_id",job.course_id).limit(1);
     let ok=Boolean(b&&c&&b.course_id===c.id&&validEmail(job.recipient_email)&&(!qa||qa.length===0)
      &&job.recipient_email.trim().toLowerCase()===String(b.guest_email||"").trim().toLowerCase()
      &&c.archived_at===null&&c.status==="published");
     if(job.kind==="booking_cancelled")ok=ok&&["cancelled","refunded"].includes(b.booking_status);
     else{
      const key2=":"+Math.floor(new Date(c.starts_at).getTime()/1000)+":";
      // event_key «test:…» (nur von Hand in der Datenbank): Testversand auch für eine stornierte Buchung.
      ok=ok&&(String(job.event_key||"").startsWith("test:")||b.booking_status==="confirmed"&&["paid","not_required"].includes(b.payment_status))
        &&new Date(c.starts_at).getTime()>Date.now()&&String(job.event_key||"").includes(key2);
     }
     if(!ok){state="cancelled";reason="Booking no longer eligible";skipped++;}
     else{const mail=job.kind==="booking_cancelled"?cancellationMail(b,c):courseChangedMail(b,c,await cancelLink(db,b.id),{starts_at:job.previous_starts_at,venue:job.previous_venue});
      const res=await sendHtml(key,job.id,job.recipient_email,mail);state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;}
    }else if(job.kind==="waitlist_joined"||job.kind==="waitlist_offer"){
     const {data:w,error:wErr}=await db.from("course_waitlist")
      .select("id,course_id,guest_name,guest_email,quantity,status,offer_token,offer_expires_at,held_quantity,leave_token")
      .eq("id",job.waitlist_id).maybeSingle();
     const {data:c,error:cErr}=await db.from("courses")
      .select("id,title,starts_at,venue,status,archived_at").eq("id",job.course_id).maybeSingle();
     let ok=Boolean(w&&c&&!wErr&&!cErr&&w.course_id===c.id&&c.archived_at===null&&c.status==="published"
      &&typeof job.recipient_email==="string"&&job.recipient_email.trim().toLowerCase()===String(w.guest_email||"").trim().toLowerCase()
      &&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.recipient_email));
     if(job.kind==="waitlist_joined")ok=ok&&w.status==="waiting";
     else ok=ok&&w.status==="offered"&&typeof w.offer_token==="string"&&new Date(w.offer_expires_at).getTime()>Date.now()+5*60000
       &&String(job.event_key||"").endsWith(":"+w.offer_token);
     if(!ok){state="cancelled";reason="Waitlist entry no longer eligible";skipped++;}
     else{
      const mail=waitlistMail(job.kind,w,c);
      const res=await sendHtml(key,job.id,job.recipient_email,mail);state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;
     }
    }else{
    const template=alias[job.kind];
    const {data:b,error:bookingError}=await db.from("course_checkout_bookings")
     .select("id,course_id,guest_name,guest_email,quantity,total_chf,booking_status,payment_status")
     .eq("id",job.booking_id).maybeSingle();
    const {data:c,error:courseError}=await db.from("courses")
     .select("id,title,starts_at,ends_at,venue,meeting_point,additional_info,status,archived_at")
     .eq("id",job.course_id).maybeSingle();
    const {data:qa}=await db.schema("private").from("sponti_stripe_qa_courses")
     .select("course_id").eq("course_id",job.course_id).limit(1);
    let allowed=Boolean(template&&b&&c&&!bookingError&&!courseError
     &&b.course_id===c.id&&typeof job.recipient_email==="string"
     &&job.recipient_email.trim().toLowerCase()===String(b.guest_email||"").trim().toLowerCase()
     &&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.recipient_email)&&(!qa||qa.length===0));
    const active=b&&b.booking_status==="confirmed"&&["paid","not_required"].includes(b.payment_status);
    const start=c?new Date(c.starts_at).getTime():0;
    const end=c?new Date(c.ends_at||new Date(start+2*3600000)).getTime():0;
    const current=Date.now(),scheduled=new Date(job.scheduled_at).getTime();
    if(job.kind==="reminder_24h"||job.kind==="reminder_12h"){
      const hours=job.kind==="reminder_24h"?24:12;
      allowed=allowed&&Boolean(active)&&c.archived_at===null&&c.status==="published"
       &&start>current&&Math.abs(scheduled-(start-hours*3600000))<=300000
       &&current-scheduled<900000;
    } else if(job.kind==="review_request"){
      allowed=allowed&&Boolean(active)&&c.archived_at===null&&c.status==="published"
       &&end+24*3600000<=current&&current<end+48*3600000;
    } else if(job.kind==="course_cancelled"){
      allowed=allowed&&Boolean(c)&&(c.archived_at!==null||c.status!=="published"||["cancelled","refunded"].includes(b.booking_status));
    } else allowed=false;
    if(!allowed){state="cancelled";reason="Booking no longer eligible or schedule changed";skipped++;}
    else{
     const fullName=String(b.guest_name||"").trim();
     const name=fullName.split(/\s+/)[0]||"liebes Sponti-Mitglied";
     const deadline=new Date(start-24*3600000);
     const refund=b.total_chf<=0
      ?"Der Kurs war kostenlos. Es ist daher keine Rückerstattung erforderlich."
      :b.payment_status==="refunded"
      ?"Wir haben dir den vollen Betrag von "+money(b.total_chf)+" automatisch zurückerstattet. Das Geld geht zurück auf das Zahlungsmittel, mit dem du bezahlt hast. Je nach Bank oder Kartenherausgeber dauert es ein paar Tage, bis du den Betrag siehst."
      :"Eine Rückerstattung ist durch diese Nachricht noch nicht bestätigt. Sponti prüft den Vorgang und informiert dich über den weiteren Ablauf. Bei Fragen wende dich bitte an info@sponti-switzerland.ch.";
     // Persönlicher Bewertungslink (nur für review_request); Fallback: Erfahrungen-Seite
     let reviewUrl="https://sponti-switzerland.ch/erfahrungen#review-form";
     if(job.kind==="review_request"){
      const {data:tok,error:tokErr}=await db.rpc("sponti_issue_review_token",{p_booking_id:b.id});
      if(tokErr||typeof tok!=="string"||!/^[0-9a-f]{48}$/.test(tok))throw Error("Review token failed");
      reviewUrl="https://sponti-switzerland.ch/bewerten?t="+tok;
     }
     const vars={
       CUSTOMER_NAME:name,COURSE_TITLE:String(c.title||"Kurs"),
       COURSE_DATETIME:dateTime(c.starts_at),COURSE_VENUE:String(c.venue||"Wird bekanntgegeben"),
       MEETING_POINT:String(c.meeting_point||c.venue||"Bitte beim Anbieter nachfragen"),
       ADDITIONAL_INFO:String(c.additional_info||"Keine zusätzlichen Angaben hinterlegt"),
       QUANTITY:String(b.quantity||1),BOOKING_NUMBER:String(b.id),
       TOTAL_PRICE:money(b.total_chf),PAYMENT_LABEL:b.payment_status==="paid"?"Zahlung bestätigt":"Keine Zahlung erforderlich",
       CANCEL_DEADLINE:dateTime(deadline),REFUND_MESSAGE:refund,CANCELLED_AT:dateTime(job.created_at),
       REVIEW_URL:reviewUrl,
       CANCEL_URL:(job.kind==="reminder_24h"||job.kind==="reminder_12h")?await cancelLink(db,b.id):"",
       MOVED:(job.kind==="reminder_24h"||job.kind==="reminder_12h")&&(await db.rpc("sponti_booking_moved",{p_booking_id:b.id})).data===true?"1":""
     };
     const mail=bookingEventMail(job.kind,b,c,vars);
     const res=await sendHtml(key,job.id,job.recipient_email,mail);state=res.state;mailId=res.id;reason=res.reason;res.state==="sent"?sent++:failed++;
    }
    }
   }catch(e){reason=e instanceof Error?e.message.slice(0,150):"Temporary email failure";failed++;}
   const {data:done,error:ackError}=await db.rpc("finish_customer_event_email",{
     p_id:job.id,p_lease_id:job.lease_id,p_status:state,p_resend_id:mailId,p_error:reason||null});
   if(ackError||done!==true)throw Error("Queue acknowledgement failed");
   await new Promise(resolve=>setTimeout(resolve,650));
  }
  return reply({ok:true,processed:(jobs||[]).length,sent,failed,skipped});
 }catch(e){console.error("Customer email worker issue",e instanceof Error?e.message:"Unknown");
  return reply({error:"Temporary customer email queue problem"},500);}
});
