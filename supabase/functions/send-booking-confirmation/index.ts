import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.117.2";
import {layout,p,hello,button,buttons,details,callout,list,small,heading,esc,toText} from "./sponti-mail.ts";
// Version 20: Ticket als PDF über den persönlichen Link (/ticket.html).
// Version 18: Stornieren/Abmelden nur noch online über den persönlichen Link (E-Mail/WhatsApp nur noch als Rückfallebene ohne Link).
// Version 16: Online stornieren über persönlichen Link (/stornieren.html), fristgerecht mit automatischer Vollrückerstattung.
// Version 15: Buchungsbestätigung im einheitlichen Sponti-Design.
// Version 14: Buchungsbestätigung als eigenes HTML (statt Resend-Vorlage), inkl. Stornieren ohne Konto (E-Mail/WhatsApp).
const expected="94c43e7fe59a1486b37038e1980b262805dec595eba016af38e75ddbe5370a10";
const SITE="https://www.sponti-switzerland.ch";
const MAIL="info@sponti-switzerland.ch";
const WHATSAPP="41794561683";
const answer=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json"}});
const fmt=(d:Date)=>d.toLocaleString("de-CH",{dateStyle:"full",timeStyle:"short",timeZone:"Europe/Zurich"})+" Uhr";
const chf=(n:number)=>new Intl.NumberFormat("de-CH",{style:"currency",currency:"CHF"}).format(n);

function buildMail(job:any,bookingNumber:string,cancelToken:string|null){
 const firstName=String(job.guest_name||"").trim().split(/\s+/)[0]||"";
 const title=String(job.title||"Kurs");
 const startDate=new Date(job.starts_at);
 const start=fmt(startDate);
 const venue=String(job.venue||"Wird noch bekanntgegeben");
 const meeting=String(job.meeting_point||"");
 const qty=Number(job.quantity)||1;
 const total=Number(job.total_chf||0);
 const free=total<=0;
 const deadlineDate=new Date(startDate.getTime()-86400000);
 const deadline=fmt(deadlineDate);
 const canCancelFree=deadlineDate.getTime()>Date.now();
 const subject="Deine Buchung ist bestätigt: «"+title.slice(0,80)+"»";
 const rows:Array<[string,string]>=[["Kurs",title],["Datum und Uhrzeit",start],["Ort",venue]];
 if(meeting&&meeting!==venue)rows.push(["Treffpunkt",meeting]);
 rows.push(["Plätze",qty===1?"1 Platz":qty+" Plätze"],["Gesamtpreis",free?"Kostenlos":chf(total)+" · bezahlt"],["Buchungsnummer",bookingNumber]);

 const mailSubject="Stornierung Buchung "+bookingNumber;
 const mailBody="Hallo Sponti-Team\n\nBitte storniert meine Buchung.\n\nBuchungsnummer: "+bookingNumber+"\nKurs: "+title+"\nDatum: "+start+"\nName: "+String(job.guest_name||"")+"\n\nDanke!";
 const mailto="mailto:"+MAIL+"?subject="+encodeURIComponent(mailSubject)+"&body="+encodeURIComponent(mailBody);
 const wa="https://wa.me/"+WHATSAPP+"?text="+encodeURIComponent("Hallo Sponti, bitte storniert meine Buchung "+bookingNumber+" ("+title+", "+start+").");
 const maps="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(meeting&&meeting!==venue?meeting+", "+venue:venue);

 const hints:string[]=[];
 if(job.additional_info)hints.push(esc(String(job.additional_info)).replace(/\n/g,"<br>"));
 if(job.cancellation_policy)hints.push("<strong>Kursbedingungen:</strong> "+esc(String(job.cancellation_policy)).replace(/\n/g,"<br>"));

 const cancelUrl=cancelToken?SITE+"/stornieren.html?t="+encodeURIComponent(cancelToken):"";
 const ticketUrl=cancelToken?SITE+"/ticket.html?t="+encodeURIComponent(cancelToken):"";
 const cancelText=canCancelFree
  ?(cancelUrl
   ?`Bis <strong>${esc(deadline)}</strong> kannst du kostenlos stornieren${free?"":". Der volle Betrag wird dir dann automatisch zurückerstattet"}. Du brauchst dafür <strong>kein Sponti-Konto</strong>: Klick einfach auf «Online stornieren». Massgebend ist der Zeitpunkt, in dem deine Stornierung bei uns eingeht.`
   :`Bis <strong>${esc(deadline)}</strong> kannst du kostenlos stornieren${free?"":" und bekommst den vollen Betrag zurück"}. Du brauchst dafür <strong>kein Sponti-Konto</strong> – schreib uns einfach mit deiner Buchungsnummer. Die Nachricht ist schon vorbereitet. Massgebend ist der Zeitpunkt, in dem deine Nachricht bei uns eingeht.`)
  :`Dein Kurs beginnt in weniger als 24 Stunden. Eine kostenlose Stornierung ist deshalb nicht mehr möglich${free?"":" und es gibt keine Rückerstattung"}. Kannst du trotzdem nicht teilnehmen? ${cancelUrl?"Klick auf «Online abmelden», dann wird dein Platz sofort frei.":"Gib uns bitte kurz Bescheid, damit wir deinen Platz freigeben können."}`;

 const body=
  hello(firstName)+
  p(`Vielen Dank für deine Buchung über Sponti. Dein Platz ist <strong>verbindlich bestätigt</strong> – du musst nichts weiter tun.`)+
  details(rows,"Deine Buchung")+
  (ticketUrl?p(`<strong>Dein Ticket:</strong> Zeig es vor Ort auf dem Handy oder ausgedruckt.`)+buttons(button(ticketUrl,"Ticket öffnen")):"")+
  (hints.length?callout(hints.join("<br><br>"),{tone:"neutral",title:"Hinweise zum Kurs"}):"")+
  buttons(button(SITE+"/kurs.html?id="+encodeURIComponent(String(job.course_id||"")),"Kursdetails ansehen","secondary"),button(maps,"Route planen","secondary"))+
  heading("Gut zu wissen")+
  list(["Wir erinnern dich 24 und nochmals 12 Stunden vor Kursbeginn per E-Mail.","Bitte sei rechtzeitig vor Ort. Ob eine verspätete Teilnahme möglich ist, entscheidet die Kursleitung.","Bewahre diese E-Mail auf – deine Buchungsnummer brauchst du bei Fragen."])+
  callout(cancelText+`<div style="margin-top:14px">${cancelUrl?button(cancelUrl,canCancelFree?"Online stornieren":"Online abmelden"):button(mailto,canCancelFree?"Per E-Mail stornieren":"Abmeldung per E-Mail","secondary")+button(wa,"Per WhatsApp","secondary")}</div>`,{tone:"warn",title:canCancelFree?"Stornieren – auch ohne Konto":"Abmelden"})+
  small(`${cancelUrl?"Funktioniert der Knopf nicht? Öffne diesen Link: "+`<a href="${esc(cancelUrl)}" style="color:#155047;word-break:break-all">${esc(cancelUrl)}</a>`+". Bei Fragen schreib an":"Funktioniert der Knopf nicht? Schreib an"} <a href="mailto:${MAIL}" style="color:#155047">${MAIL}</a> mit der Buchungsnummer ${esc(bookingNumber)}. Es gelten die <a href="${SITE}/agb#ziffer-4" style="color:#155047;font-weight:bold">AGB von Sponti</a>, Ziffer 4.`)+
  p("Wir wünschen dir viel Spass!");

 const html=layout(body,{eyebrow:"Buchung bestätigt",title:"Dein Platz ist gesichert!",intro:esc(title)+"<br>"+esc(start),preheader:title+" · "+start+" · Buchungsnummer "+bookingNumber});
 // Course-ID wird nur für den Link benötigt; fehlt sie, führt der Knopf zur Kursübersicht.
 const fixed=job.course_id?html:html.replace(SITE+"/kurs.html?id=",SITE+"/kurse?");
 return {subject,html:fixed,text:toText(fixed)};
}

Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return answer({error:"Method not allowed"},405);
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");
 if(!/^[0-9a-f]{64}$/.test(token))return answer({error:"Unauthorized"},401);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)))).map(n=>n.toString(16).padStart(2,"0")).join("");
 if(hash!==expected)return answer({error:"Unauthorized"},401);
 const payload=await req.json().catch(()=>({}));
 if(typeof payload.booking_id!=="string"||!/^[0-9a-f-]{36}$/i.test(payload.booking_id))return answer({error:"Invalid ID"},400);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:job,error:claimError}=await db.rpc("claim_booking_confirmation",{p_booking_id:payload.booking_id});
 if(claimError)return answer({error:"Unable to claim mail"},503);
 if(!job)return answer({ok:true,skipped:true});
 let sent=false,mailId:string|null=null;
 try{
  const {data:apiKey,error:keyError}=await db.rpc("welcome_mail_sending_key");
  if(keyError||!apiKey)throw new Error("Mail service missing");
  // Persönlicher Storno-Link; fehlt er (z. B. Datenbank noch ohne Funktion), bleibt es bei E-Mail/WhatsApp.
  const {data:cancelToken,error:tokenError}=await db.rpc("sponti_issue_cancel_token",{p_booking_id:payload.booking_id});
  const tok=!tokenError&&typeof cancelToken==="string"&&/^[0-9a-f]{48}$/.test(cancelToken)?cancelToken:null;
  const mail=buildMail(job,String(payload.booking_id),tok);
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":"sponti-booking-confirmation-v2/"+payload.booking_id},body:JSON.stringify({from:"Sponti <info@sponti-switzerland.ch>",reply_to:MAIL,to:[job.guest_email],subject:mail.subject,html:mail.html,text:mail.text}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error("Resend rejected request "+response.status);
  const result=await response.json();if(!result.id)throw new Error("Missing delivery ID");sent=true;mailId=result.id;
 }catch(e){console.error("Booking mail issue:",e instanceof Error?e.message:"Unknown");}
 await db.rpc("finish_booking_confirmation",{p_booking_id:payload.booking_id,p_sent:sent,p_email_id:mailId});
 return answer({ok:sent},sent?200:503);
});
