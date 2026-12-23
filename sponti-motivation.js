/* Motivationsseite: «Kleine Gründe, heute rauszugehen» – bei jedem Besuch ein anderer Spruch, per Knopf der nächste. */
(()=>{
 const text=document.querySelector('[data-impulse]');
 const next=document.querySelector('[data-impulse-next]');
 if(!text||!next)return;
 const reasons=[
  'Das Sofa ist morgen auch noch da.',
  'Du musst nichts können, um etwas anzufangen.',
  'Die Serie läuft dir nicht davon.',
  'Zwei Stunden reichen, um etwas zum ersten Mal zu tun.',
  'Vielleicht sitzt neben dir jemand, den du noch nicht kennst.',
  'Über heute Abend kannst du morgen etwas erzählen.',
  'Schief getöpfert ist auch getöpfert.',
  'Ein guter Abend braucht keinen langen Plan.'
 ];
 let index=Math.floor(Math.random()*reasons.length);
 const show=()=>{text.textContent=reasons[index];};
 show();
 next.hidden=false;
 next.addEventListener('click',()=>{index=(index+1)%reasons.length;show();});
})();
