(async()=>{const URL_BASE='https://ehifskiigrfpxeiruyxr.supabase.co';const KEY='sb_publishable_ne8xIO5aoko5eW4ONLfBRQ_uyfBBhYy';const id=new URLSearchParams(location.search).get('id');const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;const $=s=>document.querySelector(s);const fmtPrice=n=>new Intl.NumberFormat('de-CH',{style:'currency',currency:'CHF'}).format(Number(n));const fmtDate=s=>new Intl.DateTimeFormat('de-CH',{dateStyle:'full',timeStyle:'short',timeZone:'Europe/Zurich'}).format(new Date(s));const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};const DEMO_MODE=new URLSearchParams(location.search).get('demo')==='1';const waitlistToken=(()=>{const t=new URLSearchParams(location.search).get('platz')||'';return uuid.test(t)?t:null;})();let waitlistOffer=null;async function loadWaitlistOffer(course){if(!waitlistToken||DEMO_MODE)return null;try{const r=await fetch(URL_BASE+'/rest/v1/rpc/sponti_waitlist_offer',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:waitlistToken}),signal:AbortSignal.timeout(15000)});const d=await r.json();if(r.ok&&d&&d.valid&&d.course_id===course.id&&Number(d.quantity)>0)return d;}catch{}return {invalid:true};}
const SALE_LEAD_MS=2*60*60*1000;const isSaleClosed=course=>Date.now()>=new Date(course.starts_at).getTime()-SALE_LEAD_MS;
const DEMO_COURSE={id:'00000000-0000-4000-8000-000000000001',title:'Keramik-Workshop: Gestalte deine eigene Tasse',description:'Entdecke die Welt der Keramik in einem entspannten, kreativen Workshop. Du formst deine eigene Tasse von Hand und gestaltest sie nach deinen Vorstellungen. Vorkenntnisse sind nicht nötig. Die Kursleitung zeigt dir Schritt für Schritt die wichtigsten Techniken. Nach dem Brennen kann dein Werkstück zu einem späteren Zeitpunkt abgeholt werden. Alle Kursdaten sind Beispiele.',category:'kunst-handwerk',region:'luzern',venue:'Luzern – Demo-Veranstaltungsort (keine echte Adresse)',starts_at:'2026-11-14T10:00:00+01:00',price:49,seats:8,booking_url:'',ticket_type:'Digitale Buchungsbestätigung (Demo)',meeting_point:'Eingang des Demo-Ateliers in Luzern. Die genaue Adresse würde nach der Buchung mitgeteilt.',cancellation_policy:'Beispiel: Kostenlose Stornierung bis 24 Stunden vor Kursbeginn. Bei späterer Absage ist keine Rückerstattung vorgesehen. Diese Bedingungen sind nicht verbindlich.',additional_info:'Dauer: ungefähr 2 Stunden. Material und Werkzeuge sind im Beispielpreis enthalten. Bitte Kleidung tragen, die schmutzig werden darf. Geeignet ab 16 Jahren.',accessibility:'Beispielangabe: Stufenloser Eingang und barrierefreies WC. Bitte bei einer echten Buchung die Angaben des Anbieters prüfen.',help_info:'Bei Fragen zu echten Sponti-Angeboten erreichst du uns über die Kontaktseite. Für diesen Demokurs gibt es keinen Kursanbieter.',similar_experiences:'Beispiele: Töpfer-Schnupperkurs, Keramik bemalen und kreatives Gestalten.'};
function addDemoBanner(){if(!DEMO_MODE)return;const banner=make('div','booking-demo-banner','DEMO-KURS · Beispielansicht – kein echtes Angebot, keine Reservierung und keine Zahlung.');banner.setAttribute('role','note');const target=document.querySelector('.booking-breadcrumb');target?.after(banner);}
async function getCourse(){if(DEMO_MODE)return DEMO_COURSE;if(!id||!uuid.test(id))throw Error('Ungültiger Kurslink.');const params=new URLSearchParams({select:'id,title,description,category,region,venue,starts_at,ends_at,instructor,price,seats,booking_url,ticket_type,meeting_point,cancellation_policy,additional_info,accessibility,help_info,similar_experiences',id:'eq.'+id,limit:'1'});const r=await fetch(URL_BASE+'/rest/v1/courses?'+params,{headers:{apikey:KEY},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Kursdaten konnten nicht geladen werden.');const rows=await r.json();if(rows.length)return rows[0];const full=await fetch(URL_BASE+'/rest/v1/rpc/sponti_course_page',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_course_id:id}),signal:AbortSignal.timeout(15000)}).then(x=>x.ok?x.json():null).catch(()=>null);if(!full||full.id!==id)throw Error('Dieser Kurs ist nicht verfügbar.');return full;}const categories={'yoga-wellness':'Yoga & Meditation','pilates-barre':'Pilates & Barre','fitness-spinning':'Fitness & Spinning','tanz-bewegung':'Tanz','kunst-handwerk':'Töpfern & Kreatives','kochen-geniessen':'Kochen & Geniessen','fotografie-design':'Fotografie & Design','natur-draussen':'Natur & Draussen'};function facts(target,course){[['Datum & Uhrzeit',fmtDate(course.starts_at)],['Ort',window.SpontiPlaces?.format(course.venue||course.region||'Schweiz')||course.venue||course.region||'Schweiz'],['Region',window.SpontiPlaces?.region(course.region||'Schweiz')||course.region||'Schweiz'],['Freie Plätze',String(course.seats||0)]].forEach(([k,v])=>{const row=make('div','summary-row');row.append(make('span','',k),make('strong','',v));target.append(row);});}let c;try{addDemoBanner();c=await getCourse();waitlistOffer=await loadWaitlistOffer(c);if(waitlistOffer&&!waitlistOffer.invalid)c.seats=Number(waitlistOffer.quantity);$('#checkout-title').textContent=c.title;facts($('#checkout-facts'),c);$('#book-back').href=DEMO_MODE?'/kurs.html?demo=1':'/kurs.html?id='+encodeURIComponent(c.id);$('#payment-return').href=DEMO_MODE?'/kurs.html?demo=1':'/kurs.html?id='+encodeURIComponent(c.id);const select=$('#booking-quantity');for(let i=1;i<=Math.min(10,Math.max(1,Number(c.seats)||1));i++){const opt=make('option','',String(i));opt.value=String(i);select.append(opt);}const total=()=>{const quantity=Number(select.value)||1;const unitPrice=Math.round(Number(c.price)*100)/100;const totalPrice=Math.round(unitPrice*100)*quantity/100;const unitText=fmtPrice(unitPrice);const totalText=fmtPrice(totalPrice);$('#checkout-unit-price').textContent=unitText;$('#checkout-unit-price-breakdown').textContent=unitText;$('#checkout-quantity').textContent=quantity+' '+(quantity===1?'Platz':'Plätze');$('#checkout-formula').textContent=quantity+' × '+unitText+' = '+totalText;$('#checkout-total').textContent=totalText;};select.addEventListener('change',total);total();$('#booking-status').hidden=true;$('#booking-layout').hidden=false;const bookingSteps=[...document.querySelectorAll('.booking-process > .booking-step')];let highestReached=0;const revealBookingStep=step=>{const target=bookingSteps.indexOf(step);if(target<0||target>highestReached+1)return;highestReached=Math.max(highestReached,target);bookingSteps.forEach((section,index)=>{const active=section===step;const body=section.querySelector('.booking-step-body');const toggle=section.querySelector('[data-booking-step-toggle]');section.classList.toggle('is-current',active);toggle.disabled=index>highestReached;toggle.setAttribute('aria-expanded',String(active));if(active){if(body.hidden){body.hidden=false;body.classList.remove('is-revealing');void body.offsetWidth;body.classList.add('is-revealing');window.setTimeout(()=>body.classList.remove('is-revealing'),600);}}else{body.hidden=true;body.classList.remove('is-revealing');}});step.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});};bookingSteps.forEach((section,index)=>{const toggle=section.querySelector('[data-booking-step-toggle]');toggle.addEventListener('click',()=>{if(index>highestReached)return;revealBookingStep(section);if(index===2)startTurnstile();});});const form=$('#booking-form');const saleCutoffMessage='Der Ticketverkauf endet zwei Stunden vor Kursbeginn. Für diesen Termin sind keine weiteren Buchungen möglich.';const blockClosedSale=()=>{if(!isSaleClosed(c))return false;const status=$('#prefill-status');if(status)status.textContent=saleCutoffMessage;const notice=$('#checkout-return-notice');if(notice){notice.textContent=saleCutoffMessage;notice.dataset.state='warning';notice.hidden=false;}form.querySelector('button[type="submit"]')?.setAttribute('disabled','');$('#activity-next')?.setAttribute('disabled','');$('#paid-checkout-button')?.setAttribute('disabled','');$('#free-confirm-button')?.setAttribute('disabled','');return true;};const terms=form.elements.accept_terms;const termsLabel=$('#booking-terms-label');const termsError=$('#booking-terms-error');const validateContact=()=>{for(const field of ['first_name','last_name','email','phone']){const input=form.elements[field];if(!input.checkValidity()){revealBookingStep($('#step-contact'));input.reportValidity();return false;}}return true;};const updateTermsError=show=>{termsLabel.classList.toggle('is-invalid',show);termsError.hidden=!show;if(show){terms.setAttribute('aria-invalid','true');}else{terms.removeAttribute('aria-invalid');}};const validateFinal=()=>{if(!validateContact())return false;if(!terms.checked){updateTermsError(true);terms.focus();terms.scrollIntoView({behavior:'smooth',block:'center'});return false;}updateTermsError(false);return true;};terms.addEventListener('invalid',()=>updateTermsError(true));terms.addEventListener('change',()=>updateTermsError(!terms.checked));form.addEventListener('submit',e=>{e.preventDefault();if(blockClosedSale())return;if(!form.dataset.checkoutMode){$('#booking-identity-status').textContent='Bitte wähle zuerst Gastbuchung oder Kundenkonto.';$('#step-contact').scrollIntoView({behavior:'smooth',block:'start'});return;}if(!validateContact())return;revealBookingStep($('#step-activity'));});
// Ladebalken, solange die Stripe-Zahlungsseite vorbereitet und geladen wird. Die echte Dauer ist
// nicht bekannt, deshalb nähert sich der Balken dem Ende nur an (Animation in booking-pages.css).
const stripeLoading=(()=>{
 const dialog=make('dialog','booking-stripe-loading');
 dialog.setAttribute('aria-labelledby','stripe-loading-title');
 const title=make('h2','','Zahlungsseite wird geöffnet');title.id='stripe-loading-title';title.tabIndex=-1;
 const bar=make('div','booking-stripe-loading-bar');
 bar.setAttribute('role','progressbar');bar.setAttribute('aria-labelledby','stripe-loading-title');
 bar.append(make('span'));
 const text=make('p');text.setAttribute('role','status');
 const link=make('a','booking-primary','Zahlungsseite öffnen');
 dialog.append(title,bar,text,link);
 dialog.addEventListener('cancel',event=>event.preventDefault());
 document.body.append(dialog);
 let timer=0;
 return {
  get active(){return dialog.open;},
  show(){
   window.clearTimeout(timer);link.hidden=true;
   text.textContent='Du wirst gleich zur sicheren Zahlung bei Stripe weitergeleitet. Bitte schliesse dieses Fenster nicht.';
   if(dialog.open)return;
   if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
   title.focus({preventScroll:true});
  },
  // Lädt Stripe ungewöhnlich lange, kann man die Zahlungsseite selbst öffnen.
  offerLink(url){
   timer=window.setTimeout(()=>{link.href=url;link.hidden=false;text.textContent='Das dauert länger als üblich. Du kannst die Zahlungsseite auch selbst öffnen.';},12000);
  },
  hide(){
   window.clearTimeout(timer);
   if(dialog.close){if(dialog.open)dialog.close();}else dialog.removeAttribute('open');
  }
 };
})();
// Stornobedingungen vor der Zahlung (AGB Ziffer 4.3): genaue Frist, oder deutlicher Hinweis, wenn sie schon vorbei ist.
const updateCancellationNote=()=>{
 const box=$('#refund-policy-note');
 if(Number(c.price)===0){box.hidden=true;return;}
 const deadline=new Date(c.starts_at).getTime()-24*60*60*1000;
 const late=Date.now()>=deadline;
 box.classList.toggle('is-late',late);
 $('#refund-policy-title').textContent=late?'Keine kostenlose Stornierung mehr möglich':'Kostenlos stornieren bis 24 Stunden vor Kursbeginn';
 $('#refund-policy-text').textContent=late
  ?'Der Kurs beginnt in weniger als 24 Stunden. Wenn du jetzt buchst und doch nicht kommst, gibt es keine Rückerstattung.'
  :'Bis '+fmtDate(deadline)+' Uhr stornierst du kostenlos und bekommst den vollen Betrag zurück. Danach gibt es keine Rückerstattung.';
};
updateCancellationNote();window.setInterval(updateCancellationNote,30000);
const free=Number(c.price)===0;const next=$('#activity-next');const payment=$('#step-payment');const paymentText=payment.querySelector('.payment-pending');const paidButton=$('#paid-checkout-button');const paidError=$('#paid-checkout-error');const checkoutMessage=$('#paid-checkout-message');let turnstileToken='';const siteKey=document.querySelector('meta[name="sponti-turnstile-site-key"]')?.content?.trim()||'';let turnstileStarted=false;const startTurnstile=()=>{if(turnstileStarted||free||DEMO_MODE||!siteKey)return;turnstileStarted=true;const render=()=>{if(!window.turnstile){turnstileStarted=false;return;}window.turnstile.render('#sponti-turnstile',{sitekey:siteKey,action:'sponti_checkout',callback:token=>{turnstileToken=token;paidButton.disabled=isSaleClosed(c);},'expired-callback':()=>{turnstileToken='';paidButton.disabled=true;},'error-callback':()=>{turnstileToken='';paidButton.disabled=true;}});checkoutMessage.textContent='Bitte bestätige die Sicherheitsprüfung. Deine ausgewählten Plätze sind während des Stripe-Zahlungsvorgangs ungefähr 15 Minuten reserviert.';};if(window.turnstile){render();return;}const load=document.createElement('script');load.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';load.async=true;load.defer=true;load.onload=render;load.onerror=()=>{turnstileStarted=false;checkoutMessage.textContent='Die Sicherheitsprüfung konnte nicht geladen werden. Bitte lade die Seite erneut.';};document.head.append(load);};if(!free&&paidButton){paidButton.addEventListener('click',async()=>{if(blockClosedSale()||!form.dataset.checkoutMode||!validateFinal()||!turnstileToken||DEMO_MODE)return;paidButton.disabled=true;paidError.textContent='';paidButton.textContent='Stripe wird geöffnet …';stripeLoading.show();try{const response=await fetch(URL_BASE+'/functions/v1/sponti-public-checkout',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({course_id:c.id,quantity:Number(select.value),guest_name:(form.elements.first_name.value+' '+form.elements.last_name.value).trim(),guest_email:form.elements.email.value.trim(),guest_phone:form.elements.phone.value.trim(),accept_terms:form.elements.accept_terms.checked,turnstile_token:turnstileToken,...(waitlistOffer&&!waitlistOffer.invalid?{waitlist_token:waitlistToken}:{})}),signal:AbortSignal.timeout(25000)});const result=await response.json();if(!response.ok||!result.checkout_url||!/^https:\/\/checkout\.stripe\.com\//.test(result.checkout_url))throw Error(result.error||'Zahlung derzeit nicht verfügbar.');if(!uuid.test(result.booking_id)||!uuid.test(result.cancel_token))throw Error('Checkout-Referenz fehlt. Bitte kontaktiere Sponti.');try{sessionStorage.setItem('sponti-checkout-return:'+c.id,JSON.stringify({booking_id:result.booking_id,cancel_token:result.cancel_token,created_at:Date.now(),...(waitlistOffer&&!waitlistOffer.invalid?{waitlist_token:waitlistToken}:{})}));}catch{}window.location.assign(result.checkout_url);stripeLoading.offerLink(result.checkout_url);}catch(error){stripeLoading.hide();paidError.textContent=error.message||'Checkout konnte nicht geöffnet werden.';turnstileToken='';window.turnstile?.reset();paidButton.textContent='Stripe-Zahlung öffnen';}});}const intro=document.querySelector('.booking-intro p');const note=document.querySelector('.booking-summary .booking-note');if(free){intro.textContent='Kostenlosen Kurs verbindlich und ohne Zahlung buchen.';next.textContent='Weiter zur Buchungsbestätigung →';payment.querySelector('.booking-step-title').textContent='Buchungsbestätigung';paymentText.replaceChildren(make('strong','','Kostenlose Buchung abschliessen'),make('p','','Akzeptiere die AGB und bestätige anschliessend deine kostenlose Buchung.'));note.textContent='Kostenloser Kurs · keine Zahlung erforderlich. Die Reservierung wird erst nach erfolgreichem Abschluss bestätigt.';}else{intro.textContent='Prüfe deine Kursdetails. Die sichere Onlinezahlung wird derzeit für den öffentlichen Betrieb vorbereitet.';}let submitting=false;const freeButton=$('#free-confirm-button');if(free)freeButton.hidden=false;next.addEventListener('click',()=>{if(submitting||blockClosedSale())return;if(!form.dataset.checkoutMode){$('#booking-identity-status').textContent='Bitte wähle zuerst aus, ob du als Gast oder mit Kundenkonto buchen möchtest.';$('#step-contact').scrollIntoView({behavior:'smooth',block:'start'});return;}if(!validateContact())return;revealBookingStep(payment);if(!free)startTurnstile();});freeButton.addEventListener('click',async()=>{if(!free||submitting||blockClosedSale()||!form.dataset.checkoutMode)return;if(!validateFinal())return;if(DEMO_MODE){paymentText.replaceChildren(make('strong','','Demo-Modus: keine Buchung durchgeführt.'),make('p','','Dieser Beispielkurs erzeugt keine echte Reservierung.'));revealBookingStep(payment);return;}submitting=true;freeButton.disabled=true;const prior=freeButton.textContent;freeButton.textContent='Buchung wird geprüft …';try{const response=await fetch(URL_BASE+'/rest/v1/rpc/book_free_course_with_terms',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_course_id:c.id,p_name:(form.elements.first_name.value+' '+form.elements.last_name.value).trim(),p_email:form.elements.email.value.trim(),p_phone:form.elements.phone.value.trim(),p_quantity:Number(select.value),p_accept_terms:form.elements.accept_terms.checked,...(waitlistOffer&&!waitlistOffer.invalid?{p_waitlist_token:waitlistToken}:{})}),signal:AbortSignal.timeout(20000)});const result=await response.json();if(!response.ok||!result.ok)throw new Error(result.message||'Buchung derzeit nicht möglich.');paymentText.replaceChildren(make('strong','','Dein Platz ist verbindlich reserviert.'),make('p','','Buchungsnummer: '+result.booking_id),make('p','','Bitte bewahre diese Buchungsnummer auf. Du benötigst keine Zahlung für diesen Kurs.'));const homeLink=make('a','booking-secondary','Jetzt zur Startseite →');homeLink.href='/';const redirectInfo=make('p','booking-muted','Du wirst in 8 Sekunden zur Startseite weitergeleitet.');paymentText.append(homeLink,redirectInfo);const ticketData={booking_number:result.booking_id,guest_name:(form.elements.first_name.value+' '+form.elements.last_name.value).trim(),quantity:Number(select.value),total_chf:0,course_title:c.title,starts_at:c.starts_at,ends_at:c.ends_at,venue:c.venue,meeting_point:c.meeting_point,instructor:c.instructor};let seconds=8;const redirectTimer=window.setInterval(()=>{seconds-=1;if(seconds<=0){window.clearInterval(redirectTimer);window.location.assign('/');return;}redirectInfo.textContent='Du wirst in '+seconds+' Sekunden zur Startseite weitergeleitet.';},1000);if(window.SpontiTicket){const ticketButton=make('button','booking-primary','Ticket als PDF herunterladen');ticketButton.type='button';const ticketError=make('p','booking-note');ticketError.setAttribute('role','alert');ticketError.hidden=true;ticketButton.addEventListener('click',()=>{window.clearInterval(redirectTimer);redirectInfo.hidden=true;});window.SpontiTicket.bind(ticketButton,ticketData,ticketError);homeLink.before(ticketButton,ticketError);}revealBookingStep(payment);freeButton.hidden=true;note.textContent='Buchung bestätigt · CHF 0.00 · keine Zahlung nötig.';}catch(err){let feedback=$('#free-booking-error');if(!feedback){feedback=make('p','booking-note');feedback.id='free-booking-error';feedback.setAttribute('role','alert');freeButton.after(feedback);}feedback.textContent=err.message||'Die Buchung ist fehlgeschlagen.';try{const latest=await getCourse();const remaining=Math.max(0,Number(latest.seats)||0);c.seats=remaining;const quantity=Number(select.value)||1;const previous=quantity;select.replaceChildren();for(let i=1;i<=Math.min(10,remaining);i++){const opt=make('option','',String(i));opt.value=String(i);select.append(opt);}if(remaining){select.value=String(Math.min(previous,remaining,10));total();}const seatFact=[...$('#checkout-facts').querySelectorAll('.summary-row')].find(row=>row.querySelector('span')?.textContent==='Freie Plätze');if(seatFact)seatFact.querySelector('strong').textContent=String(remaining);if(remaining===0){feedback.textContent='Dieser Kurs ist inzwischen ausgebucht. Ein anderer Kunde hat den letzten Platz gebucht.';freeButton.disabled=true;freeButton.textContent='Ausgebucht';}else if(remaining<quantity){feedback.textContent='Die verfügbaren Plätze haben sich geändert. Es sind noch '+remaining+' frei. Bitte prüfe die Anzahl Personen und versuche es erneut.';freeButton.disabled=false;freeButton.textContent=prior;}else{freeButton.disabled=false;freeButton.textContent=prior;}}catch{freeButton.disabled=false;freeButton.textContent=prior;}}finally{submitting=false;}});
const checkoutStorageKey='sponti-checkout-return:'+c.id;
const checkoutNotice=$('#checkout-return-notice');
let checkoutReturnBusy=false;
const setCheckoutNotice=(message,type='info')=>{
 checkoutNotice.hidden=false;
 checkoutNotice.textContent=message;
 checkoutNotice.dataset.state=type;
};
const refreshAvailableSeats=async()=>{
 if(waitlistOffer&&!waitlistOffer.invalid)return;
 const fresh=await getCourse();
 const remaining=Math.max(0,Number(fresh.seats)||0);
 c.seats=remaining;
 const selectedCount=Number(select.value)||1;
 select.replaceChildren();
 for(let number=1;number<=Math.min(10,remaining);number++){
  const option=make('option','',String(number));
  option.value=String(number);select.append(option);
 }
 if(remaining){select.value=String(Math.min(selectedCount,remaining,10));total();}
 const row=[...$('#checkout-facts').querySelectorAll('.summary-row')].find(el=>el.querySelector('span')?.textContent==='Freie Plätze');
 if(row)row.querySelector('strong').textContent=String(remaining);
 if(remaining>0&&!isSaleClosed(c)){
  const contactNext=form.querySelector('button[type="submit"]');
  if(contactNext)contactNext.disabled=false;
  if(!free)paidButton.disabled=!turnstileToken;
  if(free)freeButton.disabled=false;
 }
};
const handleCheckoutReturn=async()=>{
 if(checkoutReturnBusy||DEMO_MODE)return;
 const query=new URLSearchParams(window.location.search);
 const explicit=query.get('checkout')==='cancelled';
 let stored=null;
 try{stored=JSON.parse(sessionStorage.getItem(checkoutStorageKey)||'null');}catch{}
 const bookingId=explicit&&uuid.test(query.get('booking_id')||'')?query.get('booking_id'):stored?.booking_id;
 const cancelToken=explicit&&uuid.test(query.get('cancel_token')||'')?query.get('cancel_token'):stored?.cancel_token;
 if(explicit){
  const cleanUrl=new URL(window.location.href);
  cleanUrl.searchParams.delete('checkout');
  cleanUrl.searchParams.delete('booking_id');
  cleanUrl.searchParams.delete('cancel_token');
  history.replaceState(history.state,'',cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
 }
 if(!uuid.test(bookingId||'')||!uuid.test(cancelToken||'')){
  if(explicit)setCheckoutNotice('Der Zahlungsvorgang wurde verlassen. Nicht bezahlte Plätze werden nach ungefähr 15 Minuten nach Stripe-Prüfung freigegeben.','warning');
  return;
 }
 checkoutReturnBusy=true;
 setCheckoutNotice('Abgebrochene Zahlung wird bei Stripe überprüft. Bitte einen Moment warten …');
 try{
  const response=await fetch(URL_BASE+'/functions/v1/sponti-cancel-test-checkout',{
   method:'POST',
   headers:{'Content-Type':'application/json',apikey:KEY},
   body:JSON.stringify({booking_id:bookingId,cancel_token:cancelToken}),
   signal:AbortSignal.timeout(20000)
  });
  const data=await response.json();
  if(response.ok&&data.status==='cancelled'){
   try{if(stored?.booking_id===bookingId)sessionStorage.removeItem(checkoutStorageKey);}catch{}
   if(stored?.booking_id===bookingId&&uuid.test(stored?.waitlist_token||'')&&!waitlistToken){
    window.location.replace('/buchung.html?id='+encodeURIComponent(c.id)+'&platz='+encodeURIComponent(stored.waitlist_token));
    return;
   }
   setCheckoutNotice(waitlistOffer&&!waitlistOffer.invalid?'Zahlung abgebrochen. Dein reservierter Platz bleibt bis zum Ende der Reservierung für dich bestehen.':'Zahlung abgebrochen. Deine nicht bezahlten Plätze wurden wieder freigegeben.','success');
   await refreshAvailableSeats();
  }else if(response.ok&&data.status==='paid'){
   try{if(stored?.booking_id===bookingId)sessionStorage.removeItem(checkoutStorageKey);}catch{}
   setCheckoutNotice('Die Zahlung wurde bei Stripe bereits bestätigt. Die Buchung bleibt bestehen.','success');
  }else{
   setCheckoutNotice('Zahlung noch nicht abgeschlossen. Der Status wird automatisch geprüft; offene Reservierungen werden nach ungefähr 15 Minuten nach Stripe-Prüfung freigegeben, wenn Stripe keine Zahlung bestätigt.','warning');
  }
 }catch{
  setCheckoutNotice('Stripe-Prüfung momentan nicht möglich. Unbezahlte Plätze werden automatisch nach spätestens 15 Minuten geprüft.','warning');
 }finally{
  checkoutReturnBusy=false;
  turnstileToken='';
  if(!free){
   paidButton.disabled=true;
   paidButton.textContent='Stripe-Zahlung öffnen';
   try{window.turnstile?.reset();}catch{}
  }
 }
};
window.addEventListener('pageshow',event=>{if(event.persisted){stripeLoading.hide();void handleCheckoutReturn();}});
window.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!stripeLoading.active)void handleCheckoutReturn();});
void handleCheckoutReturn();
if(waitlistOffer&&!waitlistOffer.invalid){
 const until=new Intl.DateTimeFormat('de-CH',{dateStyle:'full',timeStyle:'short',timeZone:'Europe/Zurich'}).format(new Date(waitlistOffer.expires_at));
 setCheckoutNotice('Aus deiner Platzanfrage: '+(Number(waitlistOffer.quantity)===1?'1 Platz ist':waitlistOffer.quantity+' Plätze sind')+' bis '+until+' Uhr für dich reserviert.','success');
 const parts=String(waitlistOffer.name||'').trim().split(/\s+/);
 const fill=(field,value)=>{const el=form.elements[field];if(el&&!el.value&&value)el.value=value;};
 fill('first_name',parts.shift()||'');fill('last_name',parts.join(' '));fill('email',waitlistOffer.email||'');fill('phone',waitlistOffer.phone||'');
}else if(waitlistOffer&&waitlistOffer.invalid){
 setCheckoutNotice('Dein reservierter Platz aus der Platzanfrage ist nicht mehr gültig. Du kannst nur noch freie Plätze buchen.','warning');
}
if(blockClosedSale()||Number(c.seats)<1){if(Number(c.seats)<1){$('#booking-form').querySelector('button').disabled=true;$('#prefill-status').textContent='Dieser Kurs ist derzeit ausgebucht.';}}else{window.setInterval(blockClosedSale,30000);}}catch(err){$('#booking-status').textContent=err.message+' ';$('#booking-status').append(Object.assign(make('a','','Alle Kurse ansehen'),{href:'/kurse'}));}})();