/* Seite «Für Kursanbieter»: Kursraum füllen und Anteilsrechner. */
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

 const calc=document.querySelector('[data-calc]');
 if(calc){
  const price=calc.querySelector('[data-in="price"]');
  const seats=calc.querySelector('[data-in="seats"]');
  const out=name=>calc.querySelector(`[data-out="${name}"]`);
  const chf=rappen=>`CHF ${(rappen/100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g,'’')}`;
  const update=()=>{
   // Provision gemäss AGB 7.1: 20 % unter CHF 20 pro Platz, sonst 15 %.
   const rate=Number(price.value)<20?20:15;
   const total=Number(price.value)*Number(seats.value)*100;
   const fee=Math.round(total*rate/100);
   out('price').textContent=`CHF ${price.value}`;
   out('seats').textContent=seats.value;
   out('rate').textContent=`${rate} %`;
   out('total').textContent=chf(total);
   out('fee').textContent=chf(fee);
   out('share').textContent=chf(total-fee);
   calc.querySelector('[data-split]').style.width=`${100-rate}%`;
   [price,seats].forEach(input=>input.style.setProperty('--fill',`${(input.value-input.min)/(input.max-input.min)*100}%`));
  };
  [price,seats].forEach(input=>input.addEventListener('input',update));
  update();
 }
})();
