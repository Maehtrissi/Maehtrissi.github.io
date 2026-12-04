import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.117.2";
import {layout,p,hello,button,buttons,courseCard,toText} from "./sponti-mail.ts";
// Version 6: wöchentliche Kurstipps im einheitlichen Sponti-Design (statt Resend-Vorlage).
const tokenHash="75d5d822f75aaefe45cd34b1f119fbae8d8f35a3cd0c7fcb49e67f0a460021ed";
const SITE="https://www.sponti-switzerland.ch";
const base="https://ehifskiigrfpxeiruyxr.supabase.co/functions/v1/sponti-email-unsubscribe";
const categoryNames:Record<string,string>={
 "yoga-wellness":"Yoga & Meditation","pilates-barre":"Pilates & Barre",
 "fitness-spinning":"Fitness & Spinning","tanz-bewegung":"Tanz",
 "kunst-handwerk":"Töpfern & Kreatives","kochen-geniessen":"Kochen & Geniessen",
 "fotografie-design":"Fotografie & Design","natur-draussen":"Natur & Draussen"
};
const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const sha=async (v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)))).map(n=>n.toString(16).padStart(2,"0")).join("");
const dt=(v:string)=>new Intl.DateTimeFormat("de-CH",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Zurich"}).format(new Date(v))+" Uhr";
const chf=(v:unknown)=>Number(v)>0?new Intl.NumberFormat("de-CH",{style:"currency",currency:"CHF"}).format(Number(v)):"Kostenlos";

function weeklyMail(payload:any,link:string){
 const categories:Array<string>=Array.isArray(payload.categories)?payload.categories:[];
 const label=categories.length===1?categoryNames[categories[0]]||"deine Interessen":"deine Lieblingskategorien";
 const name=String(payload.first_name||"").trim().split(/\s+/)[0];
 const courses:Array<any>=payload.courses.slice(0,3);
 const cards=courses.map(c=>courseCard({
  title:String(c.title||"Kurs"),
  meta:[c.starts_at?dt(c.starts_at):"",String(c.venue||""),c.price!==undefined?chf(c.price):"",categoryNames[c.category]||""].filter(Boolean).join(" · "),
  href:c.id?SITE+"/kurs.html?id="+encodeURIComponent(String(c.id)):SITE+"/kurse",
  cta:"Platz sichern"
 })).join("");
 const html=layout(
  hello(name&&name!=="liebes"?name:"")+
  p(`Diese Woche haben wir für <strong>${label.replace(/&/g,"&amp;")}</strong> ${courses.length===1?"einen Kurs":"ein paar Kurse"} mit freien Plätzen für dich gefunden:`)+
  cards+
  buttons(button(SITE+"/kurse","Alle Kurse ansehen"))+
  p("Freie Plätze sind oft schnell weg – wer spontan ist, ist im Vorteil."),
  {eyebrow:"Deine Kurstipps",title:"Spontan diese Woche",intro:"Ausgewählt für "+label.replace(/&/g,"&amp;")+".",
   preheader:String(courses[0]?.title||"Neue Kurse")+(courses.length>1?" und weitere Kurse mit freien Plätzen":" – noch Plätze frei"),
   footerExtra:`Du erhältst diese E-Mail, weil du die wöchentlichen Kurstipps abonniert hast. <a href="${link.replace(/&/g,"&amp;")}" style="color:#5d6f68">Kurstipps abbestellen</a> · <a href="${SITE}/profil" style="color:#5d6f68">Interessen ändern</a>`});
 return {subject:"Deine Kurstipps: "+String(courses[0]?.title||"Neue Kurse").slice(0,60)+(courses.length>1?" & mehr":""),html,text:toText(html)};
}

Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer /i,"").trim();
 if(!/^[a-f0-9]{64}$/.test(token)||await sha(token)!==tokenHash)
  return reply({error:"Unauthorized"},401);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:key,error:keyError}=await db.rpc("welcome_mail_sending_key");
  if(keyError||typeof key!=="string"||!key)return reply({error:"Email service missing"},503);
  const {data:jobs,error:claimError}=await db.rpc("claim_sponti_weekly_marketing");
  if(claimError)throw Error("Unable to claim marketing queue");
  let sent=0,failed=0,skipped=0;
  for(const job of (Array.isArray(jobs)?jobs:[])){
   let state="pending",messageId:null|string=null,reason="";
   try{
    const {data:payload,error}=await db.rpc("sponti_weekly_marketing_payload",{p_user_id:job.user_id});
    if(error||!payload||!Array.isArray(payload.courses)||!payload.courses.length){
      state="cancelled";reason="No confirmed consent or matching published courses";skipped++;
    }else{
     const link=base+"?token="+encodeURIComponent(payload.unsubscribe_token)+"&kind=weekly_courses";
     const mail=weeklyMail(payload,link);
     const response=await fetch("https://api.resend.com/emails",{
      method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json",
        "Idempotency-Key":"sponti-marketing-weekly-v1/"+job.id},
      body:JSON.stringify({from:"Sponti <info@sponti-switzerland.ch>",
       reply_to:"info@sponti-switzerland.ch",to:[payload.email],
       subject:mail.subject,html:mail.html,text:mail.text,
       headers:{"List-Unsubscribe":"<"+link+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}}),
      signal:AbortSignal.timeout(15000)
     });
     if(response.ok){const data=await response.json();if(typeof data.id!=="string")throw Error("Missing message id");
      state="sent";messageId=data.id;sent++;
     }else{state=[409,429].includes(response.status)||response.status>=500?"pending":"failed";reason="Resend HTTP "+response.status;failed++;}
    }
   }catch(e){reason=e instanceof Error?e.message.slice(0,130):"Temporary marketing mail issue";failed++;}
   const {data:done,error:ackError}=await db.rpc("finish_sponti_weekly_marketing",{
    p_id:job.id,p_lease_id:job.lease_id,p_status:state,p_resend_id:messageId,p_error:reason||null});
   if(ackError||done!==true)throw Error("Unable to acknowledge marketing queue");
   await new Promise(resolve=>setTimeout(resolve,650));
  }
  return reply({ok:true,processed:(jobs||[]).length,sent,failed,skipped});
 }catch(e){console.error("Weekly marketing worker issue",e instanceof Error?e.message:"Unknown");
  return reply({error:"Temporary marketing queue failure"},500);}
});
