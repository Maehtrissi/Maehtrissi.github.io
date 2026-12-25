(() => {
 const SALE_LEAD_MS=2*60*60*1000;
 const grid=document.querySelector('.course-grid');
 if(!grid)return;
 const categories={'yoga-wellness':['Yoga & Meditation','yoga'],'pilates-barre':['Pilates & Barre','yoga'],'fitness-spinning':['Fitness & Spinning','dance'],'tanz-bewegung':['Tanz','dance'],'kunst-handwerk':['Töpfern & Kreatives','clay'],'kochen-geniessen':['Kochen & Geniessen','pasta'],'fotografie-design':['Fotografie & Design','photo'],'natur-draussen':['Natur & Draussen','bouquet']};
 let cards=[];
 const buttons=[...document.querySelectorAll('.course-filters .filter')];
 const active=(attr)=>buttons.filter(b=>b.classList.contains('active')&&b.dataset[attr]&& !['alle','all'].includes(b.dataset[attr])).map(b=>b.dataset[attr]);
 const message=document.getElementById('course-status');
 const queryParams=new URLSearchParams(location.search);for(const [k,v] of new URLSearchParams(document.body.dataset.presetParams||''))if(!queryParams.has(k))queryParams.set(k,v);
 const searchTerm=''; // Stichwortsuche entfernt (9.12.2026)
 const selectedPlace=(queryParams.get('ort')||'').trim();
 const slugPlaces=['zug','zuerich','luzern','solothurn','aargau','andere'];
 const placeSlug=selectedPlace.toLocaleLowerCase('de-CH');
 // Mehrere Werte sind mit Komma getrennt: ?ort=zug,zuerich&filter=…&datum=…
 const list=(value)=>value.split(',').map(part=>part.trim()).filter(Boolean);
 const placeSlugs=list(placeSlug).every(place=>slugPlaces.includes(place))?list(placeSlug):[];
 const customPlace=selectedPlace&&!placeSlugs.length&&placeSlug!=='all'?placeSlug:'';
 const requestedDate=(queryParams.get('datum')||'').trim();
 const selectedDates=list(requestedDate).filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date))).sort();
 const todayRequested=queryParams.get('heute')==='1';

 const todayToggle=document.getElementById('filter-today');
 if(todayRequested&&todayToggle)todayToggle.checked=true;
 const priceSlider=document.getElementById('filter-price');
 const priceLabel=document.getElementById('filter-price-value');
 const zurichDay=(date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 const updatePriceLabel=()=>{if(priceSlider&&priceLabel){priceLabel.textContent=priceSlider.value===priceSlider.max?'Alle Preise':`Bis CHF ${priceSlider.value}`;priceSlider.style.setProperty('--price-progress',`${(Number(priceSlider.value)-Number(priceSlider.min))/(Number(priceSlider.max)-Number(priceSlider.min))*100}%`);}};
 todayToggle?.addEventListener('change',applyFilters);
 priceSlider?.addEventListener('input',()=>{updatePriceLabel();applyFilters();});
 updatePriceLabel();
 const dateNotice=document.getElementById('sponti-applied-date');
 if(selectedDates.length&&dateNotice){
  const dateLabel=document.createElement('span');
  const dateFormat=new Intl.DateTimeFormat('de-CH',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Zurich'});
  dateLabel.textContent=(selectedDates.length>1?'Gewählte Daten: ':'Gewähltes Datum: ')+selectedDates.map(date=>dateFormat.format(new Date(date+'T12:00:00Z'))).join(', ');
  const clearLink=document.createElement('a');
  const withoutDate=new URLSearchParams(location.search);
  withoutDate.delete('datum');
  clearLink.href='/kurse'+(withoutDate.toString()?'?'+withoutDate.toString():'');
  clearLink.textContent=selectedDates.length>1?'Daten entfernen':'Datum entfernen';
  dateNotice.replaceChildren(dateLabel,clearLink);
  dateNotice.hidden=false;
 }
 function applyFilters(){
  const filters=[['filter','category'],['location','location'],['day','day'],['time','time']].map(([button,card])=>({values:active(button),card}));
  let shown=0;
  for(const card of cards){const start=new Date(card.dataset.startsAt);const todayOk=!todayToggle?.checked||(zurichDay(start)===zurichDay(new Date())&&start.getTime()>Date.now()&&Number(card.dataset.seats)>0);const priceOk=!priceSlider||Number(card.dataset.price)<=Number(priceSlider.value)||priceSlider.value===priceSlider.max;const bookable=Number.isFinite(start.getTime())&&start.getTime()>Date.now()+SALE_LEAD_MS&&Number(card.dataset.seats)>0;const searchOk=!searchTerm||(card.dataset.searchText||'').includes(searchTerm);const placeOk=!customPlace||(card.dataset.placeText||'').includes(customPlace);const dateOk=!selectedDates.length||selectedDates.includes(zurichDay(start));const visible=bookable&&searchOk&&placeOk&&dateOk&&filters.every(f=>!f.values.length||f.values.includes(card.dataset[f.card]))&&todayOk&&priceOk;card.hidden=!visible;card.style.display=visible?'':'none';if(visible)shown++;}
  const empty=cards.length===0?['Aktuell sind keine Kurse veröffentlicht.','Schau bald wieder vorbei oder tritt Sponti bei, um Kursinfos zu erhalten.']:shown===0?(searchTerm?['Keine Kurse für diese Suche.','Versuche einen anderen Begriff.']:['Keine Kurse für diese Auswahl.','Für diese Filter gibt es aktuell keine Kurse. Ändere die Auswahl oder zeige alle Kurse an.']):null;
  message.classList.toggle('is-empty',!!empty);
  if(empty){const title=element('strong','course-status-title',empty[0]);const text=element('span','course-status-text',empty[1]);message.replaceChildren(title,text);}else message.textContent=`${shown} ${shown===1?'Kurs':'Kurse'} verfügbar`;
 }
 buttons.forEach(button=>button.addEventListener('click',()=>{
  const attr=['filter','location','day','time'].find(key=>button.dataset[key]);if(!attr)return;
  const group=buttons.filter(b=>b.dataset[attr]);
  if(['alle','all'].includes(button.dataset[attr])){group.forEach(b=>b.classList.remove('active'));button.classList.add('active');}
  else{
   button.classList.toggle('active');
   const allButton=group.find(b=>['alle','all'].includes(b.dataset[attr]));
   allButton?.classList.toggle('active',active(attr).length===0);
  }
  applyFilters();
 }));
 const element=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!=null)el.textContent=text;return el;};

 // ---------- «Die nächsten Kurse»: Kalender oben auf /kurse ----------
 const OWN_IMAGE=/^https:\/\/ehifskiigrfpxeiruyxr\.supabase\.co\/storage\/v1\/object\/public\/course-images\/[A-Za-z0-9\/._-]+$/;
 const upcomingRoot=document.getElementById('sponti-upcoming-events');
 const upcomingLive=document.getElementById('kurse-next-live');
 const courseUrl=(course)=>'/kurs.html?id='+encodeURIComponent(String(course.id));
 // Kalendertage als YYYY-MM-DD (Zürcher Zeit), Rechnen über 12 Uhr UTC ist unabhängig von der Sommerzeit.
 const noon=(day)=>new Date(day+'T12:00:00Z');
 const addDays=(day,count)=>new Date(noon(day).getTime()+count*86400000).toISOString().slice(0,10);
 const mondayOf=(day)=>addDays(day,-((noon(day).getUTCDay()+6)%7));
 const utcFormat=(options)=>{const format=new Intl.DateTimeFormat('de-CH',{timeZone:'UTC',...options});return day=>format.format(noon(day));};

 // Vier Wochen ab dieser Woche. Liegt der nächste Kurs später, beginnt der Kalender in dessen Woche.
 function calendarSheet(upcoming){
  const today=zurichDay(new Date());
  const byDay=new Map();
  for(const course of upcoming){const day=zurichDay(new Date(course.starts_at));byDay.set(day,[...(byDay.get(day)||[]),course]);}
  const firstCourseDay=[...byDay.keys()][0];
  let start=mondayOf(today);
  if(firstCourseDay&&firstCourseDay>addDays(start,27))start=mondayOf(firstCourseDay);
  const end=addDays(start,27);
  const month=utcFormat({month:'long'}),shortMonth=utcFormat({month:'short'});
  const sheet=element('div','kurse-calendar-sheet');
  // Die Liste darunter enthält dieselben Kurse, darum ist das Kalenderblatt für Screenreader ausgeblendet.
  sheet.setAttribute('aria-hidden','true');
  const sameMonth=start.slice(0,7)===end.slice(0,7),sameYear=start.slice(0,4)===end.slice(0,4);
  sheet.append(element('div','kurse-calendar-month',(sameMonth?'':month(start)+(sameYear?'':' '+start.slice(0,4))+' – ')+month(end)+' '+end.slice(0,4)));
  const days=element('div','kurse-calendar-days');
  days.append(...['Mo','Di','Mi','Do','Fr','Sa','So'].map(name=>element('span','kurse-calendar-weekday',name)));
  for(let i=0;i<28;i++){
   const day=addDays(start,i),onDay=byDay.get(day);
   const cell=element(onDay?'a':'span','kurse-calendar-day',String(Number(day.slice(8))));
   if(onDay){
    cell.classList.add('has-course');
    cell.href=onDay.length===1?courseUrl(onDay[0]):'/kurse?datum='+day;
    cell.title=onDay.map(course=>course.title).join(', ');
    cell.tabIndex=-1;
   }
   if(day===today)cell.classList.add('is-today');
   if(day<today)cell.classList.add('is-past');
   if(day.endsWith('-01'))cell.append(element('small','',shortMonth(day).replace('.','')));
   days.append(cell);
  }
  sheet.append(days);
  return sheet;
 }
 function showUpcoming(upcoming,note){
  if(!upcomingRoot)return;
  const list=element('div','kurse-calendar-list');
  list.append(...(note?[element('p','kurse-calendar-note',note)]:upcoming.map(upcomingRow)));
  upcomingRoot.replaceChildren(calendarSheet(upcoming),list);
  upcomingRoot.setAttribute('aria-busy','false');
  if(upcomingLive)upcomingLive.hidden=!upcoming.length;
 }
 const upcomingTime=new Intl.DateTimeFormat('de-CH',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Zurich'});
 const upcomingWeekday=utcFormat({weekday:'short'}),upcomingMonth=utcFormat({month:'short'});
 function upcomingRow(course){
  const start=new Date(course.starts_at),day=zurichDay(start),today=zurichDay(new Date());
  const weekday=day===today?'Heute':day===addDays(today,1)?'Morgen':upcomingWeekday(day).replace('.','');
  const price=Number(course.price);
  const priceText=price>0?'CHF '+(Number.isInteger(price)?price:price.toFixed(2)):'Kostenlos';
  const seats=Math.floor(Number(course.seats));
  const seatText=(seats<=3?'Noch ':'')+seats+(seats===1?' Platz':' Plätze')+(seats<=3?'':' frei');
  const row=element('a','kurse-calendar-event');
  row.href=courseUrl(course);
  const date=element('span','kurse-calendar-date');
  date.append(element('strong','',String(Number(day.slice(8)))),element('small','',upcomingMonth(day).replace('.','')));
  const info=element('span','kurse-calendar-info');
  info.append(element('strong','kurse-calendar-name',String(course.title)),
   element('span','kurse-calendar-meta',weekday+' '+upcomingTime.format(start)+' · '+priceText),
   element('span','kurse-calendar-seats'+(seats<=3?' is-low':''),seatText));
  row.append(date,info);
  return row;
 }
 function renderUpcomingCourses(courses){
  const bookingCutoff=Date.now()+SALE_LEAD_MS;
  const upcoming=courses.filter(course=>{
   const starts=new Date(course.starts_at).getTime();
   return Number.isFinite(starts)&&starts>bookingCutoff&&Number(course.seats)>0
    &&course.status==='published'&&!course.archived_at&&course.id&&course.title;
  }).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at)).slice(0,4);
  showUpcoming(upcoming,upcoming.length?'':'Gerade sind keine Plätze frei. Neue Kurse erscheinen hier, sobald sie online sind.');
 }

 const countdownText=(start)=>{const ms=start-Date.now();if(ms<=0)return 'Startet jetzt';const mins=Math.floor(ms/60000);if(mins<60)return `Startet in ${Math.max(1,mins)} Min.`;const hours=Math.floor(mins/60);if(hours<24)return `Startet in ${hours} Std. ${mins%60} Min.`;const days=Math.floor(hours/24);return `Startet in ${days} ${days===1?'Tag':'Tagen'}`;};

 function render(course){
  const card=element('article','course-card'),start=new Date(course.starts_at);card.dataset.courseId=String(course.id);
  const detailUrl='/kurs.html?id='+encodeURIComponent(course.id);
  card.tabIndex=0;card.setAttribute('role','link');card.setAttribute('aria-label',`${course.title} – Kursdetails öffnen`);
  card.addEventListener('click',e=>{if(e.target.closest('a,button,input,select,textarea'))return;window.location.assign(detailUrl);});
  card.addEventListener('keydown',e=>{if(e.target!==card)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();window.location.assign(detailUrl);}});
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(start).map(p=>[p.type,p.value]));
  const day={Mon:'mo',Tue:'th',Wed:'mi',Thu:'do',Fri:'fr',Sat:'sa',Sun:'so'}[parts.weekday];
  const category=categories[course.category]||[course.category,'clay'];
  Object.assign(card.dataset,{category:categories[course.category]?course.category:'andere',location:['zug','zuerich','luzern','solothurn','aargau','andere'].includes(course.region)?course.region:'andere',day,time:Number(parts.hour)<12?'vormittag':Number(parts.hour)<18?'nachmittag':'abend',startsAt:course.starts_at,price:String(course.price),seats:String(course.seats),placeText:[course.venue,course.region].filter(Boolean).join(' ').toLocaleLowerCase('de-CH'),searchText:[course.title,course.description,course.short_description,course.category,category[0],course.venue,course.region].filter(Boolean).join(' ').toLocaleLowerCase('de-CH')});
  const image=element('div',`course-image course-image-${category[1]}`);
  const ownImage=String(course.image_url||'');
  if(OWN_IMAGE.test(ownImage)){image.style.backgroundImage='url("'+ownImage+'")';image.style.backgroundSize='cover';image.style.backgroundPosition='center';image.classList.add('has-course-image');}
  const countdown=element('span','course-countdown course-image-countdown',countdownText(start));
  countdown.dataset.startsAt=course.starts_at;
  image.append(element('span','course-category',category[0]),countdown);
  const body=element('div','course-card-body');
  const availability=element('div','course-availability'+(Number(course.seats)===1?' is-last':Number(course.seats)===2?' is-low':''));
  const availabilityTrack=element('div','course-availability-track');availabilityTrack.setAttribute('aria-hidden','true');
  const availabilityFill=element('span','course-availability-fill');
  const remainingSeats=Math.max(0,Math.floor(Number(course.seats)||0));
  // Temporary 10-seat comparison scale until the original course capacity is stored.
  const capacity=10;
  availabilityFill.style.width=Math.min(100,remainingSeats/capacity*100)+'%';
  availabilityTrack.append(availabilityFill);availability.append(availabilityTrack);
  const heading=element('h2','');const titleLink=element('a','course-title-link',course.title);titleLink.href='/kurs.html?id='+encodeURIComponent(course.id);heading.append(titleLink);const providerRow=element('p','course-provider');providerRow.hidden=true;body.append(heading,providerRow);
  const details=element('div','course-details');
  const locationText=element('span','course-location',window.SpontiPlaces?.format(course.venue)||course.venue);
  locationText.style.display='inline-flex';locationText.style.alignItems='center';locationText.style.gap='5px';
  const locationIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  locationIcon.setAttribute('viewBox','0 0 24 24');locationIcon.setAttribute('width','15');locationIcon.setAttribute('height','15');locationIcon.setAttribute('fill','none');locationIcon.setAttribute('stroke','currentColor');locationIcon.setAttribute('stroke-width','1.8');locationIcon.setAttribute('stroke-linecap','round');locationIcon.setAttribute('stroke-linejoin','round');locationIcon.setAttribute('aria-hidden','true');
  const pinOutline=document.createElementNS('http://www.w3.org/2000/svg','path');pinOutline.setAttribute('d','M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z');
  const pinCenter=document.createElementNS('http://www.w3.org/2000/svg','circle');pinCenter.setAttribute('cx','12');pinCenter.setAttribute('cy','10');pinCenter.setAttribute('r','2.5');
  locationIcon.append(pinOutline,pinCenter);locationText.prepend(locationIcon);
  const courseDate=new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(start);
  const dateText=element('span','course-event-date',courseDate+' Uhr');
  const calendarIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  calendarIcon.setAttribute('viewBox','0 0 24 24');calendarIcon.setAttribute('width','15');calendarIcon.setAttribute('height','15');calendarIcon.setAttribute('fill','none');calendarIcon.setAttribute('stroke','currentColor');calendarIcon.setAttribute('stroke-width','1.8');calendarIcon.setAttribute('stroke-linecap','round');calendarIcon.setAttribute('stroke-linejoin','round');calendarIcon.setAttribute('aria-hidden','true');
  const calendarFrame=document.createElementNS('http://www.w3.org/2000/svg','rect');
  calendarFrame.setAttribute('x','3');calendarFrame.setAttribute('y','5');calendarFrame.setAttribute('width','18');calendarFrame.setAttribute('height','16');calendarFrame.setAttribute('rx','2');
  const calendarLines=document.createElementNS('http://www.w3.org/2000/svg','path');
  calendarLines.setAttribute('d','M7 3v4M17 3v4M3 10h18');
  calendarIcon.append(calendarFrame,calendarLines);dateText.prepend(calendarIcon);
  details.append(locationText,dateText);
  const seatsCompact=element('div','course-seats-footer');
  const seatsRow=element('div','course-seats-footer-row');
  seatsRow.append(element('span','', 'Freie Plätze'),element('strong','',String(course.seats)));
  seatsCompact.append(seatsRow,availability);
  const booking=element('a','course-book','Details & buchen');booking.href='/kurs.html?id='+encodeURIComponent(course.id);booking.style.textDecoration='none';
  const priceFooter=element('div','course-price-footer');
  const priceInfo=element('div','course-price-info');
  priceInfo.append(element('span','', 'Preis pro Platz'),element('strong','course-price',new Intl.NumberFormat('de-CH',{style:'currency',currency:'CHF'}).format(Number(course.price))));
  priceFooter.append(priceInfo,booking);
  body.append(details,seatsCompact,priceFooter);card.append(image,body);return card;
 }
async function linkCourseProviders(targetCards){
  try{
   const response=await fetch('https://ehifskiigrfpxeiruyxr.supabase.co/rest/v1/rpc/list_public_course_providers',{
    method:'POST',
    headers:{apikey:'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy','Content-Type':'application/json'},
    body:'{}',
    signal:AbortSignal.timeout(15000)
   });
   if(!response.ok)return;
   const providers=await response.json();
   if(!Array.isArray(providers))return;
   const index=new Map();
   const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
   for(const provider of providers){
    if(!provider||!uuid.test(String(provider.provider_id))||!String(provider.company||'').trim())continue;
    for(const course of (Array.isArray(provider.courses)?provider.courses:[])){
     if(course?.id)index.set(String(course.id),provider);
    }
   }
   if(cards!==targetCards)return;
   for(const card of targetCards){
    const provider=index.get(card.dataset.courseId);
    if(!provider)continue;
    const row=card.querySelector('.course-provider');
    if(!row)continue;
    const name=String(provider.company).trim();
    const link=element('a','',name);
    link.href='/anbieterprofil?id='+encodeURIComponent(String(provider.provider_id));
    row.replaceChildren(document.createTextNode('Anbieter: '),link);
    row.hidden=false;
    card.dataset.searchText+=' '+name.toLocaleLowerCase('de-CH');
   }
   applyFilters();
  }catch{/* Kursübersicht auch bei nicht erreichbaren Anbieterprofilen weiterhin anzeigen. */}
 }
 async function load(){
  grid.setAttribute('aria-busy','true');message.textContent='Kurse werden geladen …';
  try{
   const courses=[];
   for(let offset=0;;offset+=500){
    const query=new URLSearchParams({select:'*',order:'starts_at.asc,id.asc',limit:'500',offset:String(offset)});
    const response=await fetch('https://ehifskiigrfpxeiruyxr.supabase.co/rest/v1/courses?'+query,{headers:{apikey:'sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy'},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('Kurse konnten nicht geladen werden.');
    const data=await response.json();if(!Array.isArray(data))throw new Error('Ungültige Antwort.');courses.push(...data);if(data.length<500)break;
   }
   renderUpcomingCourses(courses);
   cards=courses.filter(c=>new Date(c.starts_at).getTime()>Date.now()+SALE_LEAD_MS&&Number(c.seats)>0).map(render);grid.replaceChildren(...cards);
   for(const [attr,values] of [['filter',list(queryParams.get('filter')||'')],['location',placeSlugs]]){
    const group=buttons.filter(b=>b.dataset[attr]);const matches=group.filter(b=>values.includes(b.dataset[attr]));
    if(matches.length)group.forEach(b=>b.classList.toggle('active',matches.includes(b)));
   }
   applyFilters();
   document.dispatchEvent(new Event('sponti:filters-applied'));
   void linkCourseProviders(cards);
   const pending=new URLSearchParams(location.search).get('course');
   if(pending && /^[0-9a-f-]{36}$/i.test(pending)){
    const selectedCourse=courses.find(c=>String(c.id)===pending);
    if(selectedCourse)window.location.replace('/buchung.html?id='+encodeURIComponent(selectedCourse.id));
   }
  }catch{showUpcoming([],'Die nächsten Termine konnten gerade nicht geladen werden.');message.replaceChildren(document.createTextNode('Die Kurse konnten gerade nicht geladen werden. '));const retry=element('button','filter','Erneut versuchen');retry.type='button';retry.addEventListener('click',load);message.append(retry);}
  finally{grid.setAttribute('aria-busy','false');}
 }
 load();
 window.setInterval(()=>document.querySelectorAll('.course-countdown[data-starts-at]').forEach(el=>{const start=new Date(el.dataset.startsAt);el.textContent=countdownText(start);}),60000);
})();
