import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.117.2";
import {layout as frame,p,hello,button,buttons,details,callout,list,small,heading,esc,toText,courseCard,type MailOptions} from "./sponti-mail.ts";
// Version 3: alle Anbietermails im einheitlichen Sponti-Design (keine Resend-Vorlagen mehr), mit Klartext-Version.
// Version 6: Hinweis, freie Plätze selbst zu ändern oder per WhatsApp zu melden (course_check, account_live).
// Version 5: course_check, 4 Tage vor dem Kurs «Stimmen alle Angaben?».
// Version 4: free_phase_ended, die Gratisphase endet automatisch.
// Version 2: zusätzlich account_live, free_phase_ending, course_online, course_changed, waitlist_joined (eigenes HTML).

const tokenHash="75d5d822f75aaefe45cd34b1f119fbae8d8f35a3cd0c7fcb49e67f0a460021ed";
const SITE="https://www.sponti-switzerland.ch";
const BOARD=SITE+"/anbieter";
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
});
async function digest(token:string):Promise<string>{
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))))
 .map(x=>x.toString(16).padStart(2,"0")).join("");
}
const layout=(body:string,o:MailOptions)=>frame(body,{...o,audience:"anbieter"});
const board=(label="Zum Anbieterboard")=>buttons(button(BOARD,label));
// Fester Link in den Bereich «Abo»: Direkte Links ins Stripe-Kundenportal laufen nach kurzer Zeit ab.
const aboBoard=(label:string)=>buttons(button(BOARD+"?bereich=abo",label));
const seats=(n:unknown)=>{const q=Number(n||0);return q===1?"1 Platz":q+" Plätze";};

export function providerHtmlMail(kind:string,v:any):{subject:string,html:string}|null{
 const hi=hello(v.CONTACT||v.COMPANY||"");
 const title=String(v.COURSE_TITLE||"Kurs");
 const courseRows:Array<[string,string]>=[["Kurs",title],["Datum",String(v.COURSE_DATETIME||"")],["Ort",String(v.COURSE_VENUE||"")]];
 if(kind==="booking"){
  return {subject:"Neue Buchung: «"+title.slice(0,80)+"»",html:layout(
   hi+p(`Super – für deinen Kurs ist eine neue Buchung eingegangen. Die Buchung ist bestätigt, du musst nichts weiter tun.`)+
   details([...courseRows,["Plätze",seats(v.QUANTITY)],["Betrag",String(v.TOTAL_CHF||"")+" · "+String(v.PAYMENT_LABEL||"")],["Buchungsnummer",String(v.BOOKING_NUMBER||"")]],"Buchung")+
   details([["Name",String(v.CUSTOMER_NAME||"")],["E-Mail",String(v.CUSTOMER_EMAIL||"")],["Telefon",String(v.CUSTOMER_PHONE||"")]],"Teilnehmer/in")+
   callout(`Noch frei: <strong>${esc(seats(v.REMAINING_SEATS))}</strong>. Vor dem Kurs bekommst du automatisch die aktuelle Teilnehmerliste.`,{tone:"info"})+
   board("Buchungen ansehen"),
   {eyebrow:"Neue Buchung",title:"Du hast eine neue Buchung",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:String(v.CUSTOMER_NAME||"")+" hat "+seats(v.QUANTITY)+" gebucht."})};
 }
 if(kind==="booking_cancelled"){
  return {subject:"Buchung storniert: «"+title.slice(0,80)+"»",html:layout(
   hi+p(`Eine Buchung für deinen Kurs wurde storniert. Der Platz ist wieder frei und kann neu gebucht werden.`)+
   details([...courseRows,["Teilnehmer/in",String(v.CUSTOMER_NAME||"")],["Plätze",seats(v.QUANTITY)],["Buchungsnummer",String(v.BOOKING_NUMBER||"")],["Storniert am",String(v.CANCELLATION_DATETIME||"")]])+
   callout(esc(v.REFUND_MESSAGE||""),{tone:"neutral",title:"Was das für dich heisst"})+
   p(`Freie Plätze jetzt: <strong>${esc(seats(v.REMAINING_SEATS))}</strong>.`)+board(),
   {eyebrow:"Stornierung",title:"Eine Buchung wurde storniert",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:String(v.CUSTOMER_NAME||"")+" hat storniert."})};
 }
 if(kind==="list_24h"||kind==="list_3h"){
  const lines:string[]=[];
  for(let i=1;i<=8;i++){const block=String(v["ATTENDEES_"+i]||"").trim();if(block)lines.push(...block.split("\n"));}
  const rows=lines.map(l=>{const m=l.match(/^(\d+)\.\s*(.*?)\s+–\s+(.*?)\s+–\s+(\d+) Platz\/Plätze\s+–\s+Buchung\s+(\S+)$/);
   return m?`<tr><td style="padding:10px 12px;border-bottom:1px solid #e3e7dd;font:13px 'DM Sans',Helvetica,Arial,sans-serif;color:#5d6f68;width:26px">${esc(m[1])}</td><td style="padding:10px 12px;border-bottom:1px solid #e3e7dd;font:15px 'DM Sans',Helvetica,Arial,sans-serif;color:#19342d"><strong>${esc(m[2])}</strong><br><span style="font-size:13px;color:#5d6f68">${esc(m[3])}</span></td><td align="right" style="padding:10px 12px;border-bottom:1px solid #e3e7dd;font:bold 14px 'DM Sans',Helvetica,Arial,sans-serif;color:#155047;white-space:nowrap">${esc(seats(m[4]))}</td></tr>`
    :`<tr><td colspan="3" style="padding:10px 12px;border-bottom:1px solid #e3e7dd;font:14px 'DM Sans',Helvetica,Arial,sans-serif;color:#19342d">${esc(l)}</td></tr>`;}).join("");
  const table=lines.length?`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px;border:1px solid #e3e7dd;border-radius:16px;border-collapse:separate;overflow:hidden">${rows}</table>`
   :callout("Für diesen Kurs gibt es aktuell keine bestätigten Buchungen.",{tone:"neutral"});
  const h24=kind==="list_24h";
  return {subject:"Teilnehmerliste "+(h24?"für morgen":"– in 3 Stunden")+": «"+title.slice(0,80)+"»",html:layout(
   hi+p(h24?"Morgen findet dein Kurs statt. Hier ist die aktuelle Teilnehmerliste:":"In rund 3 Stunden beginnt dein Kurs. Hier ist die finale Teilnehmerliste:")+
   details([...courseRows,["Buchungen",String(v.BOOKING_COUNT||"0")],["Teilnehmende",String(v.PARTICIPANT_COUNT||"0")],["Stand",String(v.SNAPSHOT_DATETIME||"")]])+
   heading("Teilnehmende")+table+
   small("Die Liste kannst du jederzeit auch im Anbieterboard als PDF oder Excel herunterladen. Bitte behandle die Kontaktdaten vertraulich und nutze sie nur für diesen Kurs.")+
   board("Im Anbieterboard öffnen"),
   {eyebrow:h24?"Morgen":"In 3 Stunden",title:"Deine Teilnehmerliste",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:String(v.PARTICIPANT_COUNT||"0")+" Teilnehmende · "+String(v.COURSE_DATETIME||"")})};
 }
 if(kind==="course_check"){
  // Alle Kurse eines Anbieters am gleichen Tag kommen zusammen in eine Mail.
  const items:Array<any>=Array.isArray(v.COURSES)?v.COURSES:[];
  if(!items.length)return null;
  const one=items.length===1,first=String(items[0].title||"Kurs"),day=String(items[0].start||"").slice(0,10);
  const block=(c:any)=>{
   const missing:string[]=[];
   if(!c.meeting_point)missing.push("Treffpunkt");
   if(!c.has_description)missing.push("Beschreibung");
   if(!c.has_image)missing.push("Kursbild");
   return details([["Kurs",String(c.title||"Kurs")],["Beginn",String(c.start||"")],["Ende",String(c.end||"")],["Ort",String(c.venue||"")],["Treffpunkt",String(c.meeting_point||"")],["Preis",String(c.price||"")],["Gebucht",seats(c.booked)],["Noch frei",seats(c.free)]])+
    (missing.length?callout(`Bei diesem Kurs fehlt noch: <strong>${esc(missing.join(", "))}</strong>. Mit vollständigen Angaben wissen die Teilnehmenden, was sie erwartet.`,{tone:"warn",title:"Noch nicht ausgefüllt"}):"")+
    p(`<a href="${SITE}/kurs.html?id=${encodeURIComponent(String(c.id||""))}" style="color:#155047;font-weight:bold">Kursseite ansehen</a>`);
  };
  return {subject:one?"In 4 Tagen: Stimmt alles bei «"+first.slice(0,80)+"»?":"In 4 Tagen: Stimmt alles bei deinen "+items.length+" Kursen?",html:layout(
   hi+p(one?"In 4 Tagen findet dein Kurs statt. Schau kurz, ob alle Angaben noch stimmen:":`Am ${esc(day)} finden ${items.length} Kurse von dir statt. Schau kurz, ob alle Angaben noch stimmen:`)+
   items.map(block).join("")+
   p("<strong>Alles richtig?</strong> Dann musst du nichts tun.")+
   p("<strong>Etwas stimmt nicht?</strong> Passe den Kurs im Anbieterboard unter «Meine Kurse» an."+(items.some(c=>Number(c.booked)>0)?" Änderst du Datum, Beginn oder Ort, informieren wir alle, die schon gebucht haben, automatisch per E-Mail.":""))+
   p("<strong>Plätze ausserhalb von Sponti vergeben?</strong> Ändere die freien Plätze selbst oder klick beim Kurs auf «Plätze per WhatsApp melden». Wir passen sie so schnell wie möglich an, aber nicht rund um die Uhr. Wenn es eilt, ändere sie bitte selbst.")+
   board("Kurs anpassen")+
   small("Sobald jemand gebucht hat, bekommst du die Teilnehmerliste 24 Stunden und nochmals 3 Stunden vor dem Kurs."),
   {eyebrow:"In 4 Tagen",title:one?"Stimmt bei deinem Kurs alles?":"Stimmt bei deinen Kursen alles?",intro:one?esc(first)+" · "+esc(items[0].start):esc(day)+" · "+items.length+" Kurse",preheader:"Kurz prüfen: Datum, Ort, Preis und freie Plätze."})};
 }
 if(kind==="course_cancelled"){
  const n=Number(v.BOOKING_COUNT||0);
  return {subject:"Kurs abgesagt: «"+title.slice(0,80)+"»",html:layout(
   hi+p(`Dein Kurs wurde abgesagt und ist nicht mehr buchbar.`)+details(courseRows)+
   callout(n>0?`Wir haben die ${n===1?"Person, die":esc(n+" Personen, die")} gebucht ${n===1?"hat":"haben"}, per E-Mail informiert. Alle Infos zur Rückerstattung haben sie direkt von uns erhalten.`:"Für diesen Kurs gab es keine Buchungen, es musste niemand informiert werden.",{tone:"info",title:"Teilnehmende informiert"})+
   p("Hast du einen neuen Termin? Leg ihn einfach im Anbieterboard an.")+board("Neuen Termin anlegen"),
   {eyebrow:"Kurs abgesagt",title:"Dein Kurs wurde abgesagt",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:"Absage bestätigt"+(n>0?" – Teilnehmende informiert.":".")})};
 }
 if(kind==="review"){
  const published=String(v.REVIEW_STATUS||"")==="Veröffentlicht";
  return {subject:"Neue Bewertung für «"+title.slice(0,80)+"»",html:layout(
   hi+p(`Für deinen Kurs ist eine neue Bewertung eingegangen.`)+
   `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;background:#f7f6ef;border:1px solid #e3e7dd;border-radius:16px;border-collapse:separate"><tr><td style="padding:20px 22px"><div style="font-family:Georgia,serif;font-size:34px;line-height:0.6;color:#d7f277">&ldquo;</div><div style="font-family:Georgia,serif;font-size:17px;line-height:1.55;color:#19342d">${esc(v.REVIEW_TEXT||"").replace(/\n/g,"<br>")}</div><div style="margin-top:12px;font-family:Helvetica,Arial,sans-serif;font-size:13px;color:#5d6f68">${esc(v.REVIEWER_NAME||"")} · ${esc(v.REVIEW_DATETIME||"")}</div></td></tr></table>`+
   details([["Kurs",title],["Status",String(v.REVIEW_STATUS||"")]])+
   p(published?"Die Bewertung ist auf Sponti sichtbar. Du kannst im Anbieterboard öffentlich darauf antworten – das zeigt Wertschätzung und wirkt auf neue Teilnehmende sehr vertrauenswürdig.":"Wir prüfen die Bewertung kurz, bevor sie veröffentlicht wird. Danach kannst du im Anbieterboard darauf antworten.")+
   board("Bewertung ansehen"),
   {eyebrow:"Neue Bewertung",title:"Jemand hat deinen Kurs bewertet",intro:esc(title),preheader:String(v.REVIEW_TEXT||"").slice(0,90)})};
 }
 if(kind==="account_live"){
  return {subject:"Du bist live auf Sponti",html:layout(
   hi+p(`Super Neuigkeiten: <strong>${esc(v.COMPANY)}</strong> ist ab sofort auf Sponti sichtbar. Dein Profil ist öffentlich, und deine Kurse können jetzt gebucht werden.`)+
   details([["Gratisphase bis",String(v.FREE_UNTIL||"")],["Danach","Die Gratisphase endet automatisch, wir erinnern dich 14 Tage vorher. Freiwillig: Standard-Tarif mit zusätzlicher Werbung für CHF 15 pro Monat. Ohne ihn bleiben deine Kurse buchbar."],["Provision","20 % bis und mit CHF 20 pro Platz, 15 % über CHF 20"]],"Deine Konditionen")+
   heading("So holst du das Meiste heraus")+
   list(["Veröffentliche Kurse mit freien Plätzen – gerne auch kurzfristig.","Lade schöne Bilder hoch und beschreibe, was die Teilnehmenden erwartet.","Halte Datum, Ort und freie Plätze immer aktuell.","Plätze ausserhalb von Sponti vergeben? Ändere sie selbst oder melde sie uns unter «Meine Kurse» per WhatsApp."])+
   board(),
   {eyebrow:"Willkommen",title:"Du bist live auf Sponti",intro:"Dein Profil ist öffentlich und deine Kurse sind buchbar.",preheader:String(v.COMPANY||"Dein Unternehmen")+" ist jetzt auf Sponti sichtbar."})};
 }
 if(kind==="free_phase_ending"){
  return {subject:"Deine Gratisphase bei Sponti endet am "+String(v.FREE_UNTIL||""),html:layout(
   hi+p(`Deine Gratisphase bei Sponti endet am <strong>${esc(v.FREE_UNTIL)}</strong> automatisch. Wenn du möchtest, bewerben wir deine Kurse danach mit dem <strong>Standard-Tarif für CHF 15 pro Monat</strong> zusätzlich. Die Provision pro Buchung bleibt gleich.`)+
   callout("Der Standard-Tarif startet nur, wenn du ausdrücklich zustimmst. Ohne ihn zahlst du keine Monatsgebühr, nur die zusätzliche Werbung entfällt.",{tone:"info",title:"Deine Kurse bleiben in jedem Fall sichtbar und buchbar"})+
   heading("So einfach geht’s")+
   list(["Im Anbieterkonto unter «Abo» auf «Standard-Tarif abschliessen» klicken.","Wähle, ob du monatlich eine Rechnung per E-Mail möchtest oder eine Karte hinterlegst.","Keine Mindestlaufzeit – jederzeit auf Ende des Monats kündbar."])+
   aboBoard("Standard-Tarif ansehen")+
   small(`Details findest du in unseren <a href="${SITE}/agb#ziffer-7" style="color:#155047;font-weight:bold">AGB (Ziffer 7)</a>.`),
   {eyebrow:"Gratisphase",title:"Deine Gratisphase endet bald",intro:"Am "+esc(v.FREE_UNTIL)+" – deine Kurse bleiben buchbar.",preheader:"Deine Kurse bleiben buchbar. Mit dem Standard-Tarif bewerben wir sie zusätzlich."})};
 }
 if(kind==="free_phase_ended"){
  return {subject:"Deine Gratisphase bei Sponti ist abgelaufen",html:layout(
   hi+p(`Deine Gratisphase bei Sponti ist am <strong>${esc(v.FREE_UNTIL)}</strong> abgelaufen. Dein Konto hat damit zurzeit kein Abo.`)+
   callout("Du zahlst keine Monatsgebühr, und es startet nichts von selbst. Es entfällt nur die zusätzliche Werbung.",{tone:"info",title:"Deine Kurse bleiben online und buchbar"})+
   p("Möchtest du, dass wir deine Kurse weiterhin zusätzlich bewerben? Dann kannst du dein Abo gerne in deinem Anbieterkonto verlängern: mit dem <strong>Standard-Tarif für CHF 15 pro Monat</strong>, ohne Mindestlaufzeit und jederzeit auf Ende des Monats kündbar.")+
   aboBoard("Abo verlängern")+
   p("Wir melden uns in den nächsten Tagen bei dir. Bei Fragen antworte einfach auf diese E-Mail."),
   {eyebrow:"Gratisphase",title:"Deine Gratisphase ist abgelaufen",intro:"Deine Kurse bleiben online und buchbar.",preheader:"Deine Kurse bleiben online und buchbar. Dein Abo kannst du im Anbieterkonto verlängern."})};
 }
 if(kind==="course_online"){
  const items:Array<any>=Array.isArray(v.COURSES)?v.COURSES:[];
  const one=items.length===1;
  return {subject:one?"Dein Kurs ist online: «"+String(items[0]?.title||"Kurs").slice(0,80)+"»":items.length+" Kurse sind jetzt online",html:layout(
   hi+p(one?"Dein Kurs ist jetzt auf Sponti online und kann gebucht werden:":"Diese Kurse sind jetzt auf Sponti online und können gebucht werden:")+
   items.map(c=>courseCard({title:String(c.title||"Kurs"),meta:String(c.when||""),href:SITE+"/kurs.html?id="+encodeURIComponent(String(c.id)),cta:"Kursseite ansehen"})).join("")+
   callout("Teile den Link zu deinem Kurs auf Instagram, in deinem Newsletter oder im WhatsApp-Status – so füllen sich die Plätze am schnellsten.",{tone:"info",title:"Tipp"})+
   board(),
   {eyebrow:"Online",title:one?"Dein Kurs ist online":"Deine Kurse sind online",preheader:one?String(items[0]?.title||"")+" ist jetzt buchbar.":items.length+" Kurse sind jetzt buchbar."})};
 }
 if(kind==="course_changed"){
  const n=Number(v.INFORMED_BOOKINGS||0);
  return {subject:"Dein Kurs wurde geändert: «"+title.slice(0,80)+"»",html:layout(
   hi+p("Die Änderung an deinem Kurs ist gespeichert. Das sind die aktuellen Angaben:")+details(courseRows)+
   p(n>0?`Wir haben die <strong>${n===1?"Person, die":esc(n+" Personen, die")}</strong> bereits gebucht ${n===1?"hat":"haben"}, per E-Mail über die Änderung informiert. Wer nicht mehr teilnehmen kann, bekommt den vollen Betrag zurück.`:"Für diesen Kurs gibt es noch keine Buchungen, es mussten also keine Teilnehmenden informiert werden.")+
   board(),
   {eyebrow:"Kurs geändert",title:"Deine Änderung ist gespeichert",intro:esc(title),preheader:"Neu: "+String(v.COURSE_DATETIME||"")})};
 }
 if(kind==="waitlist_joined"){
  const q=Number(v.WAITLIST_QUANTITY||1);
  return {subject:"Neue Platzanfrage für «"+title.slice(0,80)+"»",html:layout(
   hi+p("Für deinen ausgebuchten Kurs gibt es eine neue Platzanfrage auf der Warteliste.")+
   details([["Kurs",title],["Datum",String(v.COURSE_DATETIME||"")],["Anfrage von",String(v.WAITLIST_NAME||"")],["Plätze",seats(q)],["Total auf der Warteliste",seats(v.WAITLIST_TOTAL||q)]])+
   p("Wird ein Platz frei, zum Beispiel durch eine Stornierung, reserviert Sponti ihn automatisch für die nächste Person. Du musst nichts tun.")+
   callout("Hast du noch Kapazität? Erhöhe einfach die Anzahl Plätze im Anbieterboard. Die Plätze gehen dann direkt an die Warteliste.",{tone:"info",title:"Tipp"})+
   board(),
   {eyebrow:"Warteliste",title:"Neue Platzanfrage",intro:esc(title)+" · "+esc(v.COURSE_DATETIME),preheader:String(v.WAITLIST_NAME||"")+" möchte "+seats(q)+"."})};
 }
 return null;
}

Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
 if(!/^[a-f0-9]{64}$/.test(token)||await digest(token)!==tokenHash)
  return reply({error:"Unauthorized"},401);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
   auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:apiKey,error:keyError}=await db.rpc("welcome_mail_sending_key");
  if(keyError||typeof apiKey!=="string"||!apiKey)return reply({error:"Mail service not available"},503);
  const {data:jobs,error}=await db.rpc("claim_provider_event_emails");
  if(error)throw Error("Unable to claim provider emails: "+error.code);
  let sent=0,failed=0,skipped=0;
  for(const job of (Array.isArray(jobs)?jobs:[])){
    let state="pending",reason="",messageId:null|string=null;
    try{
      const htmlMail=providerHtmlMail(job.kind,job.variables||{});
      if(!htmlMail||typeof job.email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.email))
        {state="cancelled";reason="Invalid template or recipient";skipped++;}
      else{
        const response=await fetch("https://api.resend.com/emails",{
          method:"POST",
          headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json",
                   "Idempotency-Key":"sponti-provider-event-v1/"+job.id},
          body:JSON.stringify({from:"Sponti <info@sponti-switzerland.ch>",
            reply_to:"info@sponti-switzerland.ch",to:[job.email],
            subject:htmlMail.subject,html:htmlMail.html,text:toText(htmlMail.html)}),
          signal:AbortSignal.timeout(15000)
        });
        if(response.ok){
          const data=await response.json();
          if(typeof data.id!=="string")throw Error("Missing Resend message id");
          state="sent";messageId=data.id;sent++;
        } else {
          state=(response.status===409||response.status===429||response.status>=500)?"pending":"failed";
          reason="Resend HTTP "+response.status;failed++;
        }
      }
    }catch(e){failed++;reason=e instanceof Error?e.message.slice(0,130):"Email delivery uncertainty";}
    const {data:ack,error:ackError}=await db.rpc("finish_provider_event_email",{
      p_id:job.id,p_lease_id:job.lease_id,p_state:state,
      p_resend_id:messageId,p_error:reason||null});
    if(ackError||ack!==true)throw Error("Queue acknowledgement failed");
    await new Promise(resolve=>setTimeout(resolve,650));
  }
  return reply({ok:true,processed:(jobs||[]).length,sent,failed,skipped});
 }catch(e){console.error("Provider email worker failed",e instanceof Error?e.message:"Unknown");
  return reply({error:"Temporary email queue problem"},500);}
});
