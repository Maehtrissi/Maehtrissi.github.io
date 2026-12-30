(()=>{const root=document.querySelector('.sponti-provider-dashboard');if(!root)return;function updateName(){const el=document.getElementById('sponti-provider-name');const company=root.querySelector('[name="company"]')?.value?.trim()||root.querySelector('[data-provider-company]')?.textContent?.trim();if(el)el.textContent=company&&company!=='Dein Anbieterboard.'?company+'!':'!'}function go(value){root.querySelectorAll('[data-board-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.boardTab===value)));root.querySelectorAll('[data-board-view]').forEach(v=>v.classList.toggle('board-view-inactive',v.dataset.boardView!==value));updateName()}root.querySelectorAll('[data-provider-go]').forEach(b=>b.addEventListener('click',()=>{const tab=root.querySelector('[data-board-tab="'+b.dataset.providerGo+'"]');if(tab)tab.click();else go(b.dataset.providerGo)}));root.querySelector('[data-board-tab="overview"]')?.addEventListener('click',()=>go('overview'));const company=root.querySelector('[name="company"]');if(company){company.addEventListener('input',updateName);new MutationObserver(updateName).observe(company,{attributes:true,attributeFilter:['value']})}const name=root.querySelector('[data-provider-company]');if(name)new MutationObserver(updateName).observe(name,{childList:true,characterData:true,subtree:true});new MutationObserver(()=>{if(!root.hidden)updateName()}).observe(root,{attributes:true,attributeFilter:['hidden']});updateName()})();
// Menü: Vier Bereiche links, die Reiter eines Bereichs stehen oben. Links und Knöpfe klicken weiterhin
// direkt auf [data-board-tab]; Menü und Reiterzeile richten sich danach.
(()=>{
 const root=document.querySelector('.sponti-provider-dashboard');if(!root)return;
 const areas=[...root.querySelectorAll('[data-board-area]')];
 const sync=()=>{const active=root.querySelector('[data-board-tab][aria-pressed="true"]');
  areas.forEach(area=>{const open=!!active&&area.contains(active);area.hidden=!open;
   root.querySelector('[data-board-group="'+area.dataset.boardArea+'"]').setAttribute('aria-pressed',String(open));});};
 areas.forEach(area=>root.querySelector('[data-board-group="'+area.dataset.boardArea+'"]').addEventListener('click',()=>area.querySelector('[data-board-tab]').click()));
 const observer=new MutationObserver(sync);
 root.querySelectorAll('[data-board-tab]').forEach(tab=>observer.observe(tab,{attributes:true,attributeFilter:['aria-pressed']}));
 sync();
})();
