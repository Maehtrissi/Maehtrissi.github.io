/* Anteilsrechner mit Reglern: «Für Kursanbieter» und Anbieterkonto > Provision. */
(()=>{
 const calc=document.querySelector('[data-calc]');
 if(calc){
  const price=calc.querySelector('[data-in="price"]');
  const seats=calc.querySelector('[data-in="seats"]');
  const out=name=>calc.querySelector(`[data-out="${name}"]`);
  const chf=rappen=>`CHF ${(rappen/100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g,'’')}`;
  const update=()=>{
   // Provision gemäss AGB 7.1: 20 % bis und mit CHF 20 pro Platz, sonst 15 %.
   const rate=Number(price.value)<=20?20:15;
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
