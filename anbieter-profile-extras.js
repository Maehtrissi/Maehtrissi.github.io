import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.57.0';
import {renderProviderProfile} from '/sponti-provider-profile.js?v=abos-workshops-20261231';

const root=document.querySelector('[data-provider-account]');
const form=root?.querySelector('[data-provider-form="profile"]');
const specialties=root?.querySelector('[data-provider-specialties]');
const links=root?.querySelector('[data-provider-social-links]');
const logoInput=root?.querySelector('[data-provider-logo]');
const logoPreview=root?.querySelector('[data-provider-logo-preview]');
const bannerInput=root?.querySelector('[data-provider-banner]');
const bannerPreview=root?.querySelector('[data-provider-banner-preview]');
const message=root?.querySelector('[data-provider-extra-status]');
const pagePreview=root?.querySelector('[data-provider-page-preview]');
const pageLink=root?.querySelector('[data-provider-page-link]');
const pageState=root?.querySelector('[data-provider-page-state]');
const choiceNames=['audiences','languages'],detailTexts=['good_to_know','arrival_info'];
const client=createClient('https://ehifskiigrfpxeiruyxr.supabase.co','sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy',{
 auth:{storageKey:'sponti-provider-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
});
const bucket='provider-gallery';
let currentUser=null,logoPath=null,bannerPath=null,loading=false,uploading=false,previewCourses=[],previewReviews=[],previewPhotos=[],previewPasses=[];
const text=(tag,value,className)=>{const e=document.createElement(tag);e.textContent=value||'';if(className)e.className=className;return e;};
const notify=value=>{if(message)message.textContent=value;};
const safeLink=value=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null;}};
const photoUrl=path=>client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
function row(target,fields,values={}){
 const wrap=document.createElement('div');wrap.className='provider-extra-row';
 for(const [key,title,long] of fields){
  const label=document.createElement('label');label.textContent=title;
  const input=document.createElement(long?'textarea':'input');
  if(!long)input.type=key==='url'?'url':'text';
  if(long)input.rows=2;
  input.dataset.providerExtra=key;input.value=String(values[key]||'');
  input.maxLength=key==='url'?2048:key==='description'?1000:150;
  label.append(input);wrap.append(label);
 }
 const remove=text('button','Entfernen','button account-secondary');
 remove.type='button';remove.addEventListener('click',()=>{wrap.remove();renderPreviewExtras();});
 wrap.append(remove);target.append(wrap);
}
// Kursarten: gleiche Kategorien wie im Kursformular als Buttons, dazu eigene Angaben.
const SPECIALTY_OPTIONS=['Yoga & Meditation','Pilates & Barre','Fitness & Spinning','Tanz','Töpfern & Kreatives'];
const MAX_SPECIALTIES=30;
const customToggle=root?.querySelector('[data-add-specialty]');
const customBox=root?.querySelector('[data-specialty-custom]');
const customInput=customBox?.querySelector('input');
const sameName=(a,b)=>a.toLocaleLowerCase('de-CH')===b.toLocaleLowerCase('de-CH');
const readSpecialties=()=>[...specialties.querySelectorAll('button[aria-pressed="true"]')].map(b=>({name:b.dataset.name,description:b.dataset.description||''}));
const canAddSpecialty=()=>{if(readSpecialties().length<MAX_SPECIALTIES)return true;notify('Maximal '+MAX_SPECIALTIES+' Kursarten.');return false;};
function addSpecialty({name='',description=''}={},selected=true){
 name=String(name||'').trim();if(!name)return;
 let button=[...specialties.children].find(b=>sameName(b.dataset.name,name));
 if(!button){
  button=text('button',name,'provider-kind');button.type='button';button.dataset.name=name;
  button.addEventListener('click',()=>{
   const on=button.getAttribute('aria-pressed')!=='true';
   if(on&&!canAddSpecialty())return;
   button.setAttribute('aria-pressed',String(on));renderPreviewExtras();
  });
  specialties.append(button);
 }
 if(description)button.dataset.description=description;
 button.setAttribute('aria-pressed',String(selected));
}
function showSpecialties(saved=[]){
 specialties.replaceChildren();
 for(const name of SPECIALTY_OPTIONS)addSpecialty({name},false);
 for(const item of saved)addSpecialty(item);
}
function toggleCustom(open){customBox.hidden=!open;customToggle.setAttribute('aria-expanded',String(open));}
// Auch beim Speichern aufgerufen, damit eine getippte Kursart nicht verloren geht.
function commitCustom(){
 const name=customInput?.value.trim();
 if(!name||!canAddSpecialty())return;
 addSpecialty({name});customInput.value='';toggleCustom(false);renderPreviewExtras();
}
const LINK_TYPES=[['Website',[],'https://www.deine-seite.ch'],['Instagram',['instagram.com'],'https://www.instagram.com/deinname'],['Facebook',['facebook.com','fb.com'],'https://www.facebook.com/deineseite'],['TikTok',['tiktok.com'],'https://www.tiktok.com/@deinname'],['YouTube',['youtube.com','youtu.be'],'https://www.youtube.com/@deinkanal'],['LinkedIn',['linkedin.com'],'https://www.linkedin.com/company/deinname'],['WhatsApp',['wa.me','whatsapp.com'],'https://wa.me/41790000000'],['X',['x.com','twitter.com'],'https://x.com/deinname']];
const linkType=label=>LINK_TYPES.find(t=>t[0]===label);
const linkHostOk=(label,url)=>{const t=linkType(label);if(!t||!t[1].length)return true;try{const h=new URL(url).hostname.toLowerCase().replace(/^www\./,'');return t[1].some(d=>h===d||h.endsWith('.'+d));}catch{return false;}};
function addLink(value={}){
 if(links.children.length>=LINK_TYPES.length){notify('Maximal '+LINK_TYPES.length+' Links.');return;}
 row(links,[['label','Plattform',false],['url','Vollständige Webadresse (https://...)',false]],{url:value.url});
 const wrap=links.lastElementChild;const old=wrap.querySelector('[data-provider-extra="label"]');
 const select=document.createElement('select');select.dataset.providerExtra='label';
 const empty=document.createElement('option');empty.value='';empty.textContent='Plattform wählen …';select.append(empty);
 const used=new Set([...links.children].filter(r=>r!==wrap).map(r=>r.querySelector('[data-provider-extra="label"]')?.value));
 for(const [name] of LINK_TYPES){const o=document.createElement('option');o.value=name;o.textContent=name;if(used.has(name))o.disabled=true;select.append(o);}
 select.value=linkType(value.label)?value.label:'';
 old.replaceWith(select);
 const url=wrap.querySelector('[data-provider-extra="url"]');
 const hint=()=>{const t=linkType(select.value);url.placeholder=t?t[2]:'https://...';};hint();
 select.addEventListener('change',()=>{hint();for(const r of links.children){const sel=r.querySelector('select[data-provider-extra="label"]');if(!sel)continue;for(const o of sel.options){if(!o.value)continue;o.disabled=o.value!==sel.value&&[...links.children].some(x=>x!==r&&x.querySelector('[data-provider-extra="label"]')?.value===o.value);}}renderPreviewExtras();});
}
customToggle?.addEventListener('click',()=>{toggleCustom(customBox.hidden);if(!customBox.hidden)customInput.focus();});
root?.querySelector('[data-specialty-custom-add]')?.addEventListener('click',()=>{if(customInput.value.trim())commitCustom();else customInput.focus();});
customInput?.addEventListener('keydown',event=>{if(event.key!=='Enter'||event.isComposing)return;event.preventDefault();commitCustom();});
root?.querySelector('[data-add-link]')?.addEventListener('click',()=>addLink());
function readRows(parent,keys){
 return [...parent.children].map(row=>{
  const item={};for(const key of keys)item[key]=row.querySelector('[data-provider-extra="'+key+'"]')?.value.trim()||'';
  return item;
 }).filter(item=>keys.some(key=>item[key]));
}
function readDetails(){
 const details={};
 for(const name of choiceNames)details[name]=[...form.querySelectorAll('input[name="'+name+'"]:checked')].map(input=>input.value);
 for(const name of detailTexts)details[name]=form.elements[name].value.trim();
 return details;
}
function readFields(){
 commitCustom();
 const specialtiesValue=readSpecialties();
 const linkValues=readRows(links,['label','url']).filter(x=>linkType(x.label)&&safeLink(x.url)&&linkHostOk(x.label,x.url)).map(x=>({label:x.label,url:safeLink(x.url)}));
 const badLinks=readRows(links,['label','url']).filter(x=>!(linkType(x.label)&&safeLink(x.url)&&linkHostOk(x.label,x.url)));
 notify(badLinks.length?'Mindestens ein Link wurde nicht gespeichert: Wähle eine Plattform und gib die passende vollständige Adresse (https://...) ein.':'');
 return {about_text:form.elements.about_text.value.trim(),specialties:specialtiesValue,social_links:linkValues,logo_path:logoPath,banner_path:bannerPath,...readDetails()};
}
window.SpontiProviderExtras={readFields};
form?.addEventListener('input',renderPreviewExtras);
form?.addEventListener('change',renderPreviewExtras);
function renderLogo(){
 logoPreview.replaceChildren();
 if(!logoPath)return;
 const img=document.createElement('img');img.className='provider-logo-image';img.alt='Firmenlogo';img.src=photoUrl(logoPath);
 const remove=text('button','Logo entfernen','button account-secondary');remove.type='button';
 remove.addEventListener('click',async()=>{
  if(!currentUser||uploading)return;
  uploading=true;remove.disabled=true;
  const old=logoPath;
  const res=await client.from('provider_profiles').update({logo_path:null,updated_at:new Date().toISOString()}).eq('user_id',currentUser.id);
  if(res.error)notify('Logo konnte nicht entfernt werden: '+res.error.message);
  else{logoPath=null;renderLogo();renderPreviewExtras();await client.storage.from(bucket).remove([old]);notify('Logo entfernt.');}
  uploading=false;
 });
 logoPreview.append(img,remove);
}
// Vorschau mit der gleichen Darstellung wie die öffentliche Seite, aus den aktuellen Formularwerten.
function renderPreviewExtras(){
 if(!pagePreview||!currentUser)return;
 const value=name=>form.elements[name]?.value?.trim()||'';
 const fields={};for(const name of ['company','category','location','postal_code','city','website','public_email','public_phone','about_text'])fields[name]=value(name);
 renderProviderProfile(pagePreview,{...fields,...readDetails(),logo_path:logoPath,banner_path:bannerPath,
  specialties:readSpecialties(),social_links:readRows(links,['label','url']).filter(x=>x.label&&safeLink(x.url)),
  photos:previewPhotos,courses:previewCourses,passes:previewPasses,reviews:previewReviews},{preview:true});
}
// Kurse und Bewertungen wie auf der öffentlichen Seite; vor der Freigabe die eigenen aktiven Kurse.
async function loadPreviewData(){
 if(!currentUser||!pagePreview)return;
 const user=currentUser;
 const [page,photos,passes]=await Promise.all([
  client.rpc('public_provider_page',{p_id:user.id}),
  client.from('provider_photos').select('storage_path').eq('provider_id',user.id).order('created_at',{ascending:true}),
  client.from('provider_passes').select('id,name,price,billing,entries,validity,description,buy_url,on_site').eq('active',true).order('price').order('created_at').limit(20)
 ]);
 const isPublic=!page.error&&!!page.data;
 let courses=page.data?.courses||[];
 if(!isPublic){
  const own=await client.from('provider_courses').select('id,title,category,venue,starts_at,ends_at,price,seats,image_url').eq('provider_id',user.id).eq('active',true).gt('starts_at',new Date().toISOString()).order('starts_at',{ascending:true});
  courses=own.data||[];
 }
 if(currentUser?.id!==user.id)return;
 previewCourses=courses;previewPasses=passes.data||[];previewReviews=page.data?.reviews||[];previewPhotos=(photos.data||[]).map(row=>row.storage_path);
 if(pageLink){pageLink.hidden=!isPublic;pageLink.href='/anbieterprofil?id='+encodeURIComponent(user.id);}
 if(pageState&&!page.error)pageState.textContent=isPublic?'So sehen Interessierte deine Seite. Angaben und Bilder änderst du unter «Kontodaten».':'So wird deine Seite aussehen. Öffentlich sichtbar ist sie, sobald Sponti dein Konto freigegeben hat. Angaben und Bilder änderst du unter «Kontodaten».';
 renderPreviewExtras();
}
document.addEventListener('sponti-abos-geaendert',loadPreviewData);
async function refresh(){
 if(loading)return;loading=true;
 try{
  const {data:{user}}=await client.auth.getUser();currentUser=user;
  if(!user){logoPath=null;bannerPath=null;specialties?.replaceChildren();links?.replaceChildren();logoPreview?.replaceChildren();bannerPreview?.replaceChildren();pagePreview?.replaceChildren();previewCourses=[];previewReviews=[];previewPhotos=[];previewPasses=[];return;}
  const {data,error}=await client.from('provider_profiles').select('about_text,specialties,social_links,logo_path,banner_path,audiences,languages,good_to_know,arrival_info').eq('user_id',user.id).maybeSingle();
  if(error){notify('Weitere Profildaten konnten nicht geladen werden: '+error.message);return;}
  form.elements.about_text.value=data?.about_text||'';
  for(const name of choiceNames)for(const input of form.querySelectorAll('input[name="'+name+'"]'))input.checked=(data?.[name]||[]).includes(input.value);
  for(const name of detailTexts)form.elements[name].value=data?.[name]||'';
  logoPath=data?.logo_path||null;
  bannerPath=data?.banner_path||null;
  showSpecialties(Array.isArray(data?.specialties)?data.specialties:[]);links.replaceChildren();
  for(const item of Array.isArray(data?.social_links)?data.social_links:[])addLink(item);
  renderLogo();renderBanner();renderPreviewExtras();await loadPreviewData();
 }catch(error){notify(error.message||'Profil konnte nicht geladen werden.');}
 finally{loading=false;}
}
logoInput?.addEventListener('change',async()=>{
 const file=logoInput.files?.[0];logoInput.value='';
 if(!file)return;
 if(!currentUser){notify('Bitte zuerst anmelden.');return;}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){notify('Nur JPG, PNG oder WebP bis 5 MB erlaubt.');return;}
 if(uploading)return;
 uploading=true;logoInput.disabled=true;
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=currentUser.id+'/logo-'+crypto.randomUUID()+'.'+ext;
 try{
  const upload=await client.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
  if(upload.error)throw upload.error;
  const result=await client.from('provider_profiles').update({logo_path:path,updated_at:new Date().toISOString()}).eq('user_id',currentUser.id);
  if(result.error){await client.storage.from(bucket).remove([path]);throw result.error;}
  const previous=logoPath;logoPath=path;renderLogo();renderPreviewExtras();
  if(previous)await client.storage.from(bucket).remove([previous]);
  notify('Firmenlogo gespeichert.');
 }catch(error){notify('Logo-Upload fehlgeschlagen: '+error.message);}
 finally{uploading=false;logoInput.disabled=false;}
});

function renderBanner(){
 if(!bannerPreview)return;
 bannerPreview.replaceChildren();
 const outer=document.createElement('div');outer.className='provider-banner-preview'+(bannerPath?'':' is-default');
 if(bannerPath){
  const img=document.createElement('img');img.src=photoUrl(bannerPath);img.alt='Aktueller Profilbanner';outer.append(img);
 }else{
  const img=document.createElement('img');img.src='/sponti-standard-banner.webp?v=20261123b';img.alt='Sponti Standardbanner';
  outer.append(img);
 }
 bannerPreview.append(outer);
 if(bannerPath){
  const remove=text('button','Banner entfernen','button account-secondary');
  remove.type='button';remove.classList.add('provider-remove-banner');
  remove.addEventListener('click',async()=>{
   if(!currentUser||uploading)return;
   uploading=true;remove.disabled=true;if(bannerInput)bannerInput.disabled=true;
   const previous=bannerPath;
   try{
    const result=await client.from('provider_profiles').update({banner_path:null,updated_at:new Date().toISOString()}).eq('user_id',currentUser.id);
    if(result.error)throw result.error;
    bannerPath=null;renderBanner();renderPreviewExtras();
    const cleanup=await client.storage.from(bucket).remove([previous]);
    notify(cleanup.error?'Banner entfernt; alte Bilddatei konnte nicht gelöscht werden.':'Banner entfernt. Der Sponti-Standardbanner wird verwendet.');
   }catch(err){notify('Banner konnte nicht entfernt werden: '+err.message);remove.disabled=false;}
   finally{uploading=false;if(bannerInput)bannerInput.disabled=false;}
  });
  bannerPreview.append(remove);
 }
}
bannerInput?.addEventListener('change',async()=>{
 const file=bannerInput.files?.[0];bannerInput.value='';
 if(!file)return;
 if(!currentUser){notify('Bitte zuerst als Anbieter anmelden.');return;}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){
  notify('Banner: Nur JPG, PNG oder WebP bis 5 MB erlaubt.');return;
 }
 if(uploading)return;
 uploading=true;bannerInput.disabled=true;if(logoInput)logoInput.disabled=true;
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=currentUser.id+'/banner-'+crypto.randomUUID()+'.'+ext;
 try{
  const upload=await client.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
  if(upload.error)throw upload.error;
  const result=await client.from('provider_profiles').update({banner_path:path,updated_at:new Date().toISOString()}).eq('user_id',currentUser.id);
  if(result.error){await client.storage.from(bucket).remove([path]);throw result.error;}
  const previous=bannerPath;bannerPath=path;renderBanner();renderPreviewExtras();
  if(previous)await client.storage.from(bucket).remove([previous]);
  notify('Profilbanner gespeichert.');
 }catch(error){notify('Banner-Upload fehlgeschlagen: '+error.message);}
 finally{uploading=false;bannerInput.disabled=false;if(logoInput)logoInput.disabled=false;}
});

client.auth.onAuthStateChange(()=>setTimeout(refresh,0));
root?.querySelectorAll('[data-board-tab="preview"]').forEach(button=>button.addEventListener('click',loadPreviewData));
refresh();
