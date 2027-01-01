/*
 * Sponti – kleiner PDF-Schreiber ohne fremde Bibliothek (Beleg im Kundenkonto, Ticket).
 *
 *   const pdf=SpontiPdf.create({title:'Beleg'});          A4, Masse in Punkt, Nullpunkt oben links
 *   pdf.text(x,y,'Text',{size,bold,color,align})          y = Grundlinie; align: left | right | center
 *   pdf.paragraph(x,y,'Langer Text',breite,{size,bold,color,leading})  bricht um, gibt das nächste y zurück
 *   pdf.measure('Text',size,bold) / pdf.wrap('Text',breite,size,bold)
 *   pdf.line(x1,y1,x2,y2,{color,width})  pdf.rect(x,y,b,h,{color,radius,stroke,width})
 *   pdf.image(await SpontiPdf.logo('#ffffff'),x,y,b,h)    Logo als JPEG auf der angegebenen Hintergrundfarbe
 *   pdf.addPage()  pdf.blob()  pdf.save('datei.pdf')
 * Schrift: Helvetica (in jedem PDF-Programm eingebaut), mit Umlauten und « ».
 */
(()=>{
'use strict';
const W=595.28,H=841.89;
const EXTRA={'€':128,'‚':130,'„':132,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153};
const code=ch=>{const c=ch.codePointAt(0);return EXTRA[ch]??(c>=32&&c<127||c>=160&&c<256?c:null);};
// Unbekannte Zeichen (z. B. Emojis) werden weggelassen, Akzente ausserhalb von Westeuropa auf den Grundbuchstaben reduziert.
const clean=value=>[...String(value??'').normalize('NFC').replace(/[\u00a0\u202f\u2009]/g,' ').replace(/[\u2010\u2011\u2212]/g,'-')]
 .map(ch=>/\s/.test(ch)?' ':code(ch)!==null?ch:[...ch.normalize('NFD')].filter(x=>code(x)!==null).join('')).join('');
const literal=value=>[...clean(value)].map(ch=>{const c=code(ch);return ch==='('||ch===')'||ch==='\\'?'\\'+ch:c>126?'\\'+c.toString(8).padStart(3,'0'):ch;}).join('');
const n=v=>String(Math.round(v*100)/100);
const rgb=(hex='#19342d')=>[1,3,5].map(i=>n(parseInt(hex.slice(i,i+2),16)/255)).join(' ');
// Zeichenbreiten der eingebauten Helvetica (Adobe-Masse, Tausendstel der Schriftgrösse), Zeichen 32 bis 126.
const REG='278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const BOLD='278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const SPECIAL={'«':556,'»':556,'–':556,'—':1000,'’':[222,278],'‘':[222,278],'‚':[222,278],'„':[333,500],'“':[333,500],'”':[333,500],'…':1000,'•':350,'·':278,'€':556,'ß':611,'™':1000,'°':400,'©':737,'®':737,'§':556};
function charWidth(ch,bold){
 const c=code(ch);if(c===null)return 0;
 if(c<127)return (bold?BOLD:REG)[c-32];
 if(SPECIAL[ch]!==undefined)return Array.isArray(SPECIAL[ch])?SPECIAL[ch][bold?1:0]:SPECIAL[ch];
 const baseChar=ch.normalize('NFD')[0];
 // í, ï usw. sind breiter als i.
 return 'iìíîï'.includes(ch)?278:baseChar!==ch&&baseChar.charCodeAt(0)<127?(bold?BOLD:REG)[baseChar.charCodeAt(0)-32]:556;
}
const measure=(value,size=10,bold=false)=>[...clean(value)].reduce((sum,ch)=>sum+charWidth(ch,bold),0)*size/1000;
function wrap(value,width,size=10,bold=false){
 const lines=[];
 for(const block of String(value??'').split('\n')){
  let line='';
  for(let word of clean(block).split(' ').filter(Boolean)){
   if(line&&measure(line+' '+word,size,bold)<=width){line+=' '+word;continue;}
   if(line){lines.push(line);line='';}
   while(measure(word,size,bold)>width&&word.length>1){let i=word.length-1;while(i>1&&measure(word.slice(0,i),size,bold)>width)i--;lines.push(word.slice(0,i));word=word.slice(i);}
   line=word;
  }
  lines.push(line);
 }
 return lines;
}
function create({title='Sponti'}={}){
 const pages=[[]],images=[];
 const out=s=>pages[pages.length-1].push(s);
 const api={width:W,height:H,measure,wrap,
  addPage(){pages.push([]);return api;},
  text(x,y,value,{size=10,bold=false,color,align='left'}={}){
   const w=align==='left'?0:measure(value,size,bold);
   out(`BT /${bold?'F2':'F1'} ${n(size)} Tf ${rgb(color)} rg ${n(x-(align==='right'?w:align==='center'?w/2:0))} ${n(H-y)} Td (${literal(value)}) Tj ET`);
   return api;
  },
  paragraph(x,y,value,width,{leading,...o}={}){
   const step=leading||(o.size||10)*1.45;
   for(const line of wrap(value,width,o.size||10,o.bold)){api.text(x,y,line,o);y+=step;}
   return y;
  },
  line(x1,y1,x2,y2,{color='#dfe5db',width=.8}={}){out(`${rgb(color)} RG ${n(width)} w ${n(x1)} ${n(H-y1)} m ${n(x2)} ${n(H-y2)} l S`);return api;},
  rect(x,y,w,h,{color,radius=0,stroke,width=.8}={}){
   const r=Math.min(radius,w/2,h/2),k=r*.5523,b=H-y-h,t=H-y;
   const path=r?[`${n(x+r)} ${n(b)} m`,`${n(x+w-r)} ${n(b)} l`,`${n(x+w-r+k)} ${n(b)} ${n(x+w)} ${n(b+r-k)} ${n(x+w)} ${n(b+r)} c`,`${n(x+w)} ${n(t-r)} l`,
    `${n(x+w)} ${n(t-r+k)} ${n(x+w-r+k)} ${n(t)} ${n(x+w-r)} ${n(t)} c`,`${n(x+r)} ${n(t)} l`,`${n(x+r-k)} ${n(t)} ${n(x)} ${n(t-r+k)} ${n(x)} ${n(t-r)} c`,
    `${n(x)} ${n(b+r)} l`,`${n(x)} ${n(b+r-k)} ${n(x+r-k)} ${n(b)} ${n(x+r)} ${n(b)} c h`].join(' '):`${n(x)} ${n(b)} ${n(w)} ${n(h)} re`;
   out(`${color?rgb(color)+' rg ':''}${stroke?rgb(stroke)+' RG '+n(width)+' w ':''}${path} ${color&&stroke?'B':stroke?'S':'f'}`);
   return api;
  },
  image(img,x,y,w,h){if(!img)return api;let i=images.indexOf(img);if(i<0)i=images.push(img)-1;out(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(H-y-h)} cm /I${i} Do Q`);return api;},
  blob(){
   const enc=new TextEncoder(),parts=[],offsets=[];let size=0;
   const push=data=>{const bytes=typeof data==='string'?enc.encode(data):data;parts.push(bytes);size+=bytes.length;};
   const obj=(id,...body)=>{offsets[id]=size;push(id+' 0 obj\n');body.forEach(push);push('\nendobj\n');};
   const firstImage=6,firstPage=firstImage+images.length,count=firstPage+pages.length*2;
   const hex='FEFF'+[...String(title)].flatMap(ch=>ch.split('')).map(u=>u.charCodeAt(0).toString(16).padStart(4,'0')).join('').toUpperCase();
   push('%PDF-1.4\n');
   obj(1,'<< /Type /Catalog /Pages 2 0 R /Lang (de-CH) >>');
   obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>firstPage+i*2+' 0 R').join(' ')}] >>`);
   obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
   obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
   obj(5,`<< /Title <${hex}> /Producer (Sponti) >>`);
   images.forEach((img,i)=>obj(firstImage+i,`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,img.bytes,'\nendstream'));
   const xo=images.length?` /XObject << ${images.map((_,i)=>`/I${i} ${firstImage+i} 0 R`).join(' ')} >>`:'';
   pages.forEach((ops,i)=>{
    const id=firstPage+i*2,stream=ops.join('\n');
    obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo} >> /Contents ${id+1} 0 R >>`);
    obj(id+1,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
   });
   const start=size;
   push(`xref\n0 ${count}\n0000000000 65535 f \n`);
   for(let i=1;i<count;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
   push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF`);
   return new Blob(parts,{type:'application/pdf'});
  },
  save(filename){
   const url=URL.createObjectURL(api.blob()),a=document.createElement('a');
   a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }};
 return api;
}
async function logo(background='#ffffff',src='/logo.png',pixels=240){
 try{
  const img=new Image();img.src=src;await img.decode();
  const scale=Math.min(1,pixels/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const raw=atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]);
  return {bytes:Uint8Array.from(raw,c=>c.charCodeAt(0)),width:canvas.width,height:canvas.height};
 }catch{return null;}
}
window.SpontiPdf={create,logo,measure,wrap};
})();
