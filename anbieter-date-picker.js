// Eigene Kalender- und Zeitauswahl; bei fehlender Bibliothek bleibt die native Auswahl nutzbar.
(function(){
 const input=document.querySelector('[data-provider-form="course"] input[name="starts_at"]');
 if(!input||typeof window.flatpickr!=='function')return;
 // Das Kursformular ist ein Fenster (<dialog>). Nur was darin liegt, ist sichtbar und bedienbar,
 // darum wird der Kalender im Fenster angezeigt und an dessen Inhalt ausgerichtet.
 const dialog=input.closest('dialog'),holder=dialog?.querySelector('[data-course-calendar]');
 function position(self){
  const calendar=self.calendarContainer,field=self.altInput.getBoundingClientRect(),frame=dialog.getBoundingClientRect();
  const width=calendar.offsetWidth,height=calendar.offsetHeight;
  const above=field.bottom+height+4>frame.bottom&&field.top-height-4>=frame.top+70;
  calendar.style.top=(above?field.top-height-4:field.bottom+4)-frame.top+dialog.scrollTop+'px';
  calendar.style.left=Math.max(8,Math.min(field.left-frame.left,dialog.clientWidth-width-8))+'px';
  calendar.style.right='auto';
  // Ragt der Kalender unten heraus, so weit scrollen, dass auch die Uhrzeit sichtbar ist.
  const hidden=above?0:field.bottom+4+height+12-frame.bottom;
  if(hidden>0)dialog.scrollTop+=hidden;
 }
 window.flatpickr(input,{
  ...(holder?{appendTo:holder,position}:{}),
  enableTime:true,time_24hr:true,minDate:new Date(),dateFormat:"Y-m-d\\TH:i",
  altInput:true,altFormat:"d.m.Y · H:i",minuteIncrement:15,
  allowInput:false,disableMobile:true,
  locale:window.flatpickr.l10ns.de||"default",
  onChange(){input.setCustomValidity("");},
  onReady(_dates,_date,instance){
   instance.altInput.setAttribute('aria-label','Datum und Startzeit auswählen');
   instance.altInput.setAttribute('placeholder','Datum und Uhrzeit wählen');
   instance.altInput.classList.add('provider-custom-datetime');
  }
 });
})();