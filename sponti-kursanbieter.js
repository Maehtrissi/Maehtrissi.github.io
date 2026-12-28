/* Seite «Für Kursanbieter»: Kursraum füllen. */
(()=>{
 const room=document.querySelector('[data-room]');
 if(room){
  const seats=[...room.querySelectorAll('[data-seat]')];
  const pots=[...room.querySelectorAll('[data-pot]')];
  const status=room.querySelector('[data-room-status]');
  const button=room.querySelector('[data-room-fill]');
  const isTaken=seat=>seat.classList.contains('is-taken');
  const update=()=>{
   const free=seats.filter(seat=>!isTaken(seat)).length;
   room.classList.toggle('is-full',!free);
   status.textContent=free?`Noch ${free} von 6 Plätzen frei`:'Ausgebucht. So soll es sein.';
   button.textContent=free?'Platz füllen':'Nochmal';
  };
  const fill=index=>{
   if(index<0||isTaken(seats[index]))return;
   seats[index].classList.add('is-taken');
   pots[index].classList.add('is-taken');
   update();
  };
  seats.forEach((seat,index)=>seat.addEventListener('click',()=>fill(index)));
  button.addEventListener('click',()=>{
   const next=seats.findIndex(seat=>!isTaken(seat));
   if(next>=0){fill(next);return;}
   [...seats,...pots].forEach(element=>element.classList.remove('is-taken'));
   update();
  });
  button.hidden=false;
 }
})();
