// AUTOMATISCH ERZEUGT aus supabase/functions/_shared/sponti-mail.ts – nicht hier bearbeiten.
// Ändern: _shared/sponti-mail.ts anpassen, dann `npm run sync:mail`.
// Sponti Mail-Design (gemeinsam für alle E-Mails).
// Wird beim Deploy als «sponti-mail.ts» neben die index.ts jeder Mail-Funktion gelegt.
// E-Mail-sicher: Tabellen-Layout, nur Inline-Styles, Bilder optional.

export const SITE="https://www.sponti-switzerland.ch";
export const MAIL="info@sponti-switzerland.ch";
const LOGO=SITE+"/logo.png";

const C={
 page:"#efebe2",card:"#fffefa",ink:"#19342d",muted:"#5d6f68",deep:"#155047",
 lime:"#d7f277",sage:"#eef3e8",line:"#e3e7dd",orange:"#ed7a3a",cream:"#f7f6ef"
};
const SANS="'DM Sans',Helvetica,Arial,sans-serif";
const SERIF="Georgia,'Times New Roman',serif";

export const esc=(v:unknown)=>String(v??"").slice(0,4000)
 .replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));

/** Absatz (HTML wird NICHT escaped – Werte vorher mit esc() behandeln). */
export const p=(html:string,style="")=>`<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.65;color:${C.ink};${style}">${html}</p>`;
export const small=(html:string)=>`<p style="margin:0 0 14px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">${html}</p>`;
export const hello=(name:unknown)=>{const n=String(name??"").trim();return p(n?`Hallo ${esc(n)}`:"Hallo");};
export const heading=(text:string)=>`<h2 style="margin:28px 0 12px;font-family:${SERIF};font-size:20px;line-height:1.3;font-weight:normal;color:${C.deep}">${esc(text)}</h2>`;
export const link=(href:string,label:string)=>`<a href="${esc(href)}" style="color:${C.deep};font-weight:bold;text-decoration:underline">${esc(label)}</a>`;

/** Knopf (bulletproof). variant: primary | secondary */
export function button(href:string,label:string,variant:"primary"|"secondary"="primary"){
 const primary=variant==="primary";
 return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="display:inline-table;margin:0 10px 10px 0"><tr><td align="center" bgcolor="${primary?C.deep:C.card}" style="border-radius:999px;${primary?"":`border:1.5px solid ${C.deep};`}"><a href="${esc(href)}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:15px;font-weight:bold;line-height:1;color:${primary?"#ffffff":C.deep};text-decoration:none;border-radius:999px">${esc(label)}${primary?` <span style="color:${C.lime}">&rarr;</span>`:""}</a></td></tr></table>`;
}
export const buttons=(...items:string[])=>`<div style="margin:8px 0 18px">${items.join("")}</div>`;

/** Detail-Karte mit Zeilen [Label, Wert]; Werte werden escaped. */
export function details(rows:Array<[string,string]>,title=""){
 const r=rows.filter(([,v])=>String(v??"").trim()!=="");
 return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;background:${C.cream};border:1px solid ${C.line};border-radius:16px;border-collapse:separate">${title?`<tr><td colspan="2" style="padding:16px 20px 4px;font-family:${SANS};font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:${C.muted}">${esc(title)}</td></tr>`:""}${r.map(([k,v],i)=>`<tr><td valign="top" style="padding:${i===0&&!title?14:10}px 12px 10px 20px;width:38%;font-family:${SANS};font-size:13px;line-height:1.45;color:${C.muted};${i<r.length-1?`border-bottom:1px solid ${C.line};`:""}">${esc(k)}</td><td valign="top" style="padding:${i===0&&!title?14:10}px 20px 10px 0;font-family:${SANS};font-size:15px;line-height:1.45;font-weight:bold;color:${C.ink};word-break:break-word;${i<r.length-1?`border-bottom:1px solid ${C.line};`:""}">${esc(v)}</td></tr>`).join("")}</table>`;
}

/** Hinweisbox. tone: warn | info | neutral */
export function callout(html:string,opts:{title?:string,tone?:"warn"|"info"|"neutral"}={}){
 const t=opts.tone||"info";
 const s=t==="warn"?{bg:"#fdf1e9",bd:"#f2cdb2",tt:"#8a3d12"}:t==="info"?{bg:"#f1f7e4",bd:"#d3e6b0",tt:C.deep}:{bg:C.cream,bd:C.line,tt:C.ink};
 return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;background:${s.bg};border:1px solid ${s.bd};border-radius:16px;border-collapse:separate"><tr><td style="padding:16px 20px;font-family:${SANS};font-size:14px;line-height:1.6;color:${C.ink}">${opts.title?`<div style="margin:0 0 6px;font-size:15px;font-weight:bold;color:${s.tt}">${esc(opts.title)}</div>`:""}${html}</td></tr></table>`;
}

/** Aufzählung mit Häkchen; Einträge sind HTML. */
export const list=(items:string[])=>`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px">${items.map(i=>`<tr><td valign="top" style="width:28px;padding:3px 0"><span style="display:inline-block;width:20px;height:20px;border-radius:999px;background:${C.lime};color:${C.deep};font-family:${SANS};font-size:12px;font-weight:bold;line-height:20px;text-align:center">&#10003;</span></td><td style="padding:2px 0 8px;font-family:${SANS};font-size:15px;line-height:1.55;color:${C.ink}">${i}</td></tr>`).join("")}</table>`;

/** Kurs-Kachel (z. B. für Kurstipps oder «Kurs online»). */
export const courseCard=(c:{title:string,meta:string,href:string,cta?:string})=>`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px;background:${C.card};border:1px solid ${C.line};border-radius:16px;border-collapse:separate"><tr><td style="padding:16px 18px;border-left:5px solid ${C.lime};border-radius:16px"><div style="font-family:${SERIF};font-size:18px;line-height:1.3;color:${C.deep}">${esc(c.title)}</div><div style="margin:6px 0 10px;font-family:${SANS};font-size:13px;line-height:1.5;color:${C.muted}">${esc(c.meta)}</div><a href="${esc(c.href)}" style="font-family:${SANS};font-size:14px;font-weight:bold;color:${C.deep};text-decoration:none">${esc(c.cta||"Kurs ansehen")} &rarr;</a></td></tr></table>`;

export const signoff=()=>`<p style="margin:28px 0 0;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.ink}">Liebe Grüsse<br><span style="font-family:${SERIF};font-size:19px;color:${C.deep}">Dein Sponti-Team</span></p>`;

export type MailOptions={
 title?:string;            // grosse Überschrift im grünen Kopfbereich (optional)
 eyebrow?:string;          // kleines Label über der Überschrift
 intro?:string;            // Einleitung im Kopfbereich (HTML)
 preheader?:string;        // Vorschautext im Posteingang
 audience?:"kunde"|"anbieter";
 footerExtra?:string;      // HTML (z. B. Abmeldelinks)
 signoff?:boolean;         // «Liebe Grüsse» anhängen (Standard: ja)
};

/** Rahmen um jede Sponti-Mail. */
export function layout(body:string,o:MailOptions={}){
 const provider=o.audience==="anbieter";
 const pre=o.preheader?`<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">${esc(o.preheader)}${"&#847; &zwnj; &nbsp; ".repeat(30)}</div>`:"";
 const hero=o.title?`<tr><td style="padding:0 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${C.deep};border-radius:20px;border-collapse:separate"><tr><td style="padding:34px 30px 32px">${o.eyebrow?`<div style="margin:0 0 16px"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${C.lime};font-family:${SANS};font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:${C.ink}">${esc(o.eyebrow)}</span></div>`:""}<h1 style="margin:0;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:normal;color:#ffffff">${esc(o.title)}</h1>${o.intro?`<p style="margin:14px 0 0;font-family:${SANS};font-size:16px;line-height:1.6;color:#dfe9d8">${o.intro}</p>`:""}</td></tr></table></td></tr>`:"";
 const nav=provider
  ?`<a href="${SITE}/anbieter" style="color:${C.deep};text-decoration:none;font-weight:bold">Anbieterboard</a> &nbsp;·&nbsp; <a href="${SITE}/hilfe" style="color:${C.deep};text-decoration:none;font-weight:bold">Hilfe</a> &nbsp;·&nbsp; <a href="https://www.instagram.com/sponti.switzerland" style="color:${C.deep};text-decoration:none;font-weight:bold">Instagram</a>`
  :`<a href="${SITE}/kurse" style="color:${C.deep};text-decoration:none;font-weight:bold">Kurse entdecken</a> &nbsp;·&nbsp; <a href="${SITE}/hilfe" style="color:${C.deep};text-decoration:none;font-weight:bold">Hilfe &amp; FAQ</a> &nbsp;·&nbsp; <a href="https://www.instagram.com/sponti.switzerland" style="color:${C.deep};text-decoration:none;font-weight:bold">Instagram</a>`;
 return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title||"Sponti")}</title></head><body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%">${pre}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px 36px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px">
<!--hdr--><tr><td style="padding:4px 14px 18px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td valign="middle"><a href="${SITE}" style="text-decoration:none"><img src="${LOGO}" width="34" height="34" alt="" style="vertical-align:middle;border:0;display:inline-block"><span style="vertical-align:middle;margin-left:8px;font-family:${SANS};font-size:24px;font-weight:bold;letter-spacing:-0.5px;color:${C.deep}">sponti<span style="color:${C.orange}">.</span></span></a></td><td align="right" valign="middle" style="font-family:${SANS};font-size:12px;color:${C.muted}">${provider?"Für Kursanbieter":"Spontan Neues erleben"}</td></tr></table></td></tr><!--/hdr-->
<tr><td style="background:${C.card};border-radius:26px;padding:12px 0 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${hero}<tr><td style="padding:${o.title?30:26}px 32px 34px">${body}${o.signoff===false?"":signoff()}</td></tr></table></td></tr>
<tr><td align="center" style="padding:26px 20px 0;font-family:${SANS};font-size:13px;line-height:1.7;color:${C.muted}">${nav}<br><span style="font-size:12px">Fragen? Antworte einfach auf diese E-Mail oder schreib an <a href="mailto:${MAIL}" style="color:${C.muted}">${MAIL}</a>.</span><br><span style="font-size:12px">Sponti Switzerland · Pfisternweg 3 · 6340 Baar</span>${o.footerExtra?`<br><span style="font-size:12px">${o.footerExtra}</span>`:""}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Klartext-Version aus dem HTML (für bessere Zustellbarkeit). */
export function toText(html:string){
 return html
  .replace(/<div style="display:none[\s\S]*?<\/div>/,"").replace(/<!--hdr-->[\s\S]*?<!--\/hdr-->/,"")
  .replace(/<(style|title|head)[\s\S]*?<\/\1>/gi,"")
  .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,(_m,h,t)=>{const label=t.replace(/<[^>]+>/g,"").replace(/&rarr;/g,"").trim();const url=h.replace(/&amp;/g,"&");return label&&!url.startsWith("mailto:")&&label!==url?`${label}: ${url}`:label||url;})
  .replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|h1|h2|tr|div|table)>/gi,"\n").replace(/<td[^>]*>/gi," ")
  .replace(/<[^>]+>/g,"")
  .replace(/&nbsp;/g," ").replace(/&middot;|·/g,"·").replace(/&#10003;/g,"✓").replace(/&rarr;/g,"→").replace(/&#847;|&zwnj;/g,"")
  .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&")
  .split("\n").map(l=>l.replace(/[ \t]+/g," ").trim()).filter((l,i,a)=>l||a[i-1]).join("\n").trim();
}

/** Freitext (z. B. aus dem CRM) in schönes HTML umwandeln. Links werden klickbar, alleinstehende Links zu Knöpfen. */
export function textToHtml(message:string){
 const linkify=(s:string)=>esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g,u=>`<a href="${u}" style="color:${C.deep};font-weight:bold;word-break:break-all">${u}</a>`);
 return message.replace(/\r\n/g,"\n").trim().split(/\n{2,}/).map(block=>{
  const t=block.trim();
  if(/^https?:\/\/\S+$/.test(t)){
   const label=/stripe\.com/.test(t)?"Stripe-Konto einrichten":/sponti-switzerland\.ch\/anbieter/.test(t)?"Zum Anbieterboard":"Link öffnen";
   return buttons(button(t.replace(/&amp;/g,"&"),label));
  }
  const lines=t.split("\n");
  if(lines.every(l=>/^\s*[-•*]\s+/.test(l)))return list(lines.map(l=>linkify(l.replace(/^\s*[-•*]\s+/,""))));
  return p(lines.map(linkify).join("<br>"));
 }).join("");
}
